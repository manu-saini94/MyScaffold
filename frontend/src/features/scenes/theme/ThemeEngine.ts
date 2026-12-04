/**
 * The theme engine (docs/our-world-plan.md, Part B). It writes `--scene-*` custom properties, and the site tokens that
 * read them (cssFromTheme.ts, SCENE_SITE_TOKENS), on ONE `[data-theme-scope]` element and nowhere else, so a chapter's
 * theme never reaches the site chrome, the admin or another chapter. The site theme (themes/*) is untouched: the global
 * light/dark mode only picks the palette side.
 * Colour tokens are registered as `<color>`, so a morph between two themes is one WAAPI animation on the scope that
 * the browser interpolates.
 */
import { z } from 'zod'
import type { MediaSize } from '../../../services/media'
import type { Mode } from '../../../themes/registry'
import { colourTokens, isScopeToken, SCENE_COLOUR_PROPS, scopeTokens, themeTokens, type SceneTokens } from './cssFromTheme'
import { sceneThemeSchema, themeDefinitionSchema, type ThemeDefinition } from './schema'

export const SCOPE_ATTR = 'data-theme-scope'
/** Flags the engine sets on the scope for its stylesheet (heading weight, motion, the drifting gradient). */
const FLAGS = ['data-scene-weight', 'data-scene-motion', 'data-scene-drift'] as const
const EASE = 'cubic-bezier(0.65, 0, 0.35, 1)'

let registered = false

/** Registers the colour tokens with `<color>` syntax once per page (what makes them interpolate). */
export function registerSceneProperties(): void {
  if (registered) return
  registered = true
  if (typeof CSS === 'undefined' || typeof CSS.registerProperty !== 'function') return
  for (const name of SCENE_COLOUR_PROPS) {
    try {
      CSS.registerProperty({ name, syntax: '<color>', inherits: true, initialValue: 'transparent' })
    } catch {
      // already registered (a hot reload): the first registration stands
    }
  }
}

export interface ApplyOptions {
  /** The theme on screen before this one; with a duration the colours morph from it. */
  from?: ThemeDefinition
  /** The mode `from` was shown in; default the new mode (a theme change). Differs on a light/dark toggle. */
  fromMode?: Mode
  durationMs?: number
  /** The morph's CSS easing; default an in-out curve. The stage passes its transition's, so both share one clock. */
  easing?: string
  imageSize?: MediaSize
}

/** The running morph: everything else on the scope's timeline (ambient, overlays) follows `finished`. */
export interface Applied {
  finished: Promise<void>
  cancel: () => void
}

const settled: Applied = { finished: Promise.resolve(), cancel: () => undefined }

function writeTokens(scope: HTMLElement, tokens: SceneTokens) {
  const style = scope.style
  for (let i = style.length - 1; i >= 0; i--) {
    const name = style.item(i)
    if (isScopeToken(name) && !(name in tokens)) style.removeProperty(name)
  }
  for (const [name, value] of Object.entries(tokens)) style.setProperty(name, value)
}

function writeFlags(scope: HTMLElement, theme: ThemeDefinition) {
  const flag = (name: (typeof FLAGS)[number], value: string | null) =>
    value === null ? scope.removeAttribute(name) : scope.setAttribute(name, value)
  flag('data-scene-weight', theme.typography?.headingWeight ? '' : null)
  flag('data-scene-motion', theme.motion)
  flag('data-scene-drift', theme.background.type === 'gradient' && theme.background.animateGradient ? '' : null)
}

/**
 * Shows `theme` in `mode` on `scope`, which must carry `data-theme-scope`. With `from` and a duration, the colour
 * tokens tween from the old look to the new one on one animation; without, the new look applies at once.
 */
export function applyTheme(scope: HTMLElement, theme: ThemeDefinition, mode: Mode, options: ApplyOptions = {}): Applied {
  if (!scope.hasAttribute(SCOPE_ATTR)) throw new Error('applyTheme writes only on a [data-theme-scope] element')
  registerSceneProperties()
  const { from, fromMode = mode, durationMs = 0, easing = EASE, imageSize } = options
  const next = scopeTokens(theme, mode, imageSize)
  writeTokens(scope, next)
  writeFlags(scope, theme)
  if (!from || durationMs <= 0 || typeof scope.animate !== 'function') return settled

  const animation = scope.animate([colourTokens(themeTokens(from, fromMode, imageSize)), colourTokens(next)], {
    duration: durationMs,
    easing,
  })
  return {
    finished: animation.finished.then(
      () => undefined,
      () => undefined, // cancelled: the inline tokens already hold the new look
    ),
    cancel: () => animation.cancel(),
  }
}

/** The background photo variant a scope asks for: the medium one on narrow screens. */
export function sceneImageSize(): MediaSize {
  return window.innerWidth <= 820 ? 'medium' : 'full'
}

/** Removes every token and flag the engine wrote (the scope shows the plain look again). */
export function clearTheme(scope: HTMLElement): void {
  writeTokens(scope, {})
  for (const name of FLAGS) scope.removeAttribute(name)
}

/** An open chapter sends `{id, name, definition}`; a locked one only `{definition}` (the look, never a photo). */
const viewerThemeSchema = z.union([sceneThemeSchema, z.strictObject({ definition: themeDefinitionSchema })])

/** The chapter's theme from the viewer API, or null (absent, or anything that does not parse: today's look). */
export function parseViewerTheme(raw: unknown): ThemeDefinition | null {
  if (raw === null || raw === undefined) return null
  const parsed = viewerThemeSchema.safeParse(raw)
  return parsed.success ? parsed.data.definition : null
}
