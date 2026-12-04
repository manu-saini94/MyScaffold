/**
 * Builds the scene's CSS values from a PARSED theme (theme/schema.ts). Nothing here passes text through: colours are
 * the schema's hex/rgb() strings, numbers are bounded by the schema, gradients are assembled from {kind, angle, stops},
 * a photo background becomes our own /api/media URL and a font is one of a closed list of stacks. Pure functions, so
 * the engine and the tests share them.
 */
import { mediaUrl, type MediaSize } from '../../../services/media'
import type { Mode } from '../../../themes/registry'
import { DERIVED_TOKENS } from '../../../themes/siteTokens'
import { liveTones, videoIdOf, videoTones } from '../wallpapers/videos'
import { accentInk, headingInks, mutedText, onAccent, readableText, textTones } from './readableText'
import type { ThemeDefinition } from './schema'

type Gradient = Extract<ThemeDefinition['background'], { type: 'gradient' }>['value']['light']
type FontId = NonNullable<NonNullable<ThemeDefinition['typography']>['accentFont']>

/** A gradient has at most 8 stops (schema); each is its own registered colour so a morph can tween it. */
export const SCENE_STOPS = 8

/** Every colour token the engine writes; all are registered with `<color>` syntax so they interpolate. */
export const SCENE_COLOUR_PROPS = [
  '--scene-bg',
  '--scene-bg-alt',
  '--scene-surface',
  '--scene-accent',
  '--scene-accent-2',
  '--scene-accent-ink',
  '--scene-heading-1',
  '--scene-heading-2',
  '--scene-text',
  '--scene-text-muted',
  '--scene-on-accent',
  '--scene-glow',
  '--scene-ambient',
  '--scene-night',
  '--scene-night-2',
  '--scene-night-ink',
  ...Array.from({ length: SCENE_STOPS }, (_, i) => `--scene-stop-${i}`),
] as const

/**
 * Self-hosted faces first (Fraunces, Inter, Great Vibes and Alex Brush are bundled through @fontsource), then system
 * fallbacks.
 */
export const FONT_STACKS: Readonly<Record<FontId, string>> = {
  'alex-brush': "'Alex Brush', 'Great Vibes', 'Fraunces', Georgia, serif",
  'great-vibes': "'Great Vibes', 'Fraunces', Georgia, serif",
  fraunces: "'Fraunces', Georgia, 'Times New Roman', serif",
  inter: "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  'system-serif': "Georgia, 'Times New Roman', serif",
  'system-sans': "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  'system-mono': "ui-monospace, 'SFMono-Regular', Consolas, 'Liberation Mono', monospace",
}

export type SceneTokens = Record<string, string>

/** `stops[i]` written by `colour(i)`: a literal colour, or the engine's `var(--scene-stop-i)`. */
function gradientWith(g: Gradient, colour: (i: number) => string): string {
  const stops = g.stops.map((s, i) => `${colour(i)} ${s.at}%`).join(', ')
  if (g.kind === 'radial') return `radial-gradient(circle at 50% 50%, ${stops})` // a radial gradient has no angle
  if (g.kind === 'conic') return `conic-gradient(from ${g.angle}deg at 50% 50%, ${stops})`
  return `linear-gradient(${g.angle}deg, ${stops})`
}

/** The gradient as plain CSS, e.g. `linear-gradient(160deg, #121834 0%, #5c3a44 100%)`. */
export function gradientCss(g: Gradient): string {
  return gradientWith(g, (i) => g.stops[i]!.color)
}

/** The same gradient drawn from the scope's stop tokens, so the stop colours can morph. */
export function gradientTemplate(g: Gradient): string {
  return gradientWith(g, (i) => `var(--scene-stop-${i})`)
}

/** The stop colours padded to SCENE_STOPS with the last one: a morph between stop counts tweens every stop. */
function stopColours(colours: readonly string[]): string[] {
  const last = colours[colours.length - 1]!
  return Array.from({ length: SCENE_STOPS }, (_, i) => colours[i] ?? last)
}

/**
 * `--scene-background` (the image layer) and the stop colours for one look. A solid fills stop 0 only; under a photo,
 * stop 0 is the palette background (what shows while the photo loads).
 */
function backgroundTokens(bg: ThemeDefinition['background'], mode: Mode, under: string, imageSize: MediaSize): SceneTokens {
  const tokens: SceneTokens = {}
  let colours: string[]
  if (bg.type === 'gradient') {
    const g = bg.value[mode]
    tokens['--scene-background'] = gradientTemplate(g)
    colours = g.stops.map((s) => s.color)
  } else if (bg.type === 'image') {
    // the media id matched the schema's id pattern; mediaUrl also encodes it
    tokens['--scene-background'] = `url("${mediaUrl(bg.value[mode], imageSize)}")`
    colours = [under]
  } else if (bg.type === 'live') {
    // the wallpaper paints itself (SceneScope draws it); the stops carry its wash (a video: its sampled tones, or the
    // page colour while they are unknown), so a morph tweens toward it
    tokens['--scene-background'] = 'none'
    const video = videoIdOf(bg.value[mode])
    const sampled = video ? videoTones(video) : []
    colours = video ? (sampled.length ? sampled : [under]) : liveTones(bg.value[mode], mode)
  } else {
    tokens['--scene-background'] = 'none'
    colours = [bg.value[mode]]
  }
  stopColours(colours).forEach((c, i) => (tokens[`--scene-stop-${i}`] = c))
  return tokens
}

/**
 * The background colours text can sit on besides the palette tones: a gradient's stops, a solid colour, a live wash or
 * a video's tones through the veil.
 */
export function backgroundTones(bg: ThemeDefinition['background'], mode: Mode): string[] {
  if (bg.type === 'gradient') return bg.value[mode].stops.map((s) => s.color)
  if (bg.type === 'live') return liveTones(bg.value[mode], mode)
  return bg.type === 'solid' ? [bg.value[mode]] : []
}

/** Every `--scene-*` value for `theme` in `mode` (the global light/dark side, decision D7). */
export function themeTokens(theme: ThemeDefinition, mode: Mode, imageSize: MediaSize = 'full'): SceneTokens {
  const p = theme.palette[mode]
  const tones = textTones(p, backgroundTones(theme.background, mode))
  const [heading1, heading2] = headingInks(p, tones)
  // night surfaces (lightbox, constellation sky) are dark in both modes: they take the theme's dark look
  const night = theme.palette.dark
  const tokens: SceneTokens = {
    '--scene-bg': p.bg,
    '--scene-bg-alt': p.bgAlt,
    '--scene-surface': p.surface,
    '--scene-accent': p.accent,
    '--scene-accent-2': p.accent2,
    '--scene-accent-ink': accentInk(p, tones),
    '--scene-heading-1': heading1,
    '--scene-heading-2': heading2,
    '--scene-text': readableText(p, tones),
    '--scene-text-muted': mutedText(p, tones),
    '--scene-on-accent': onAccent(p, tones),
    '--scene-glow': p.glow,
    '--scene-night': night.bg,
    '--scene-night-2': night.surface,
    '--scene-night-ink': night.text,
    '--scene-ambient': theme.ambient.color?.[mode] ?? p.glow,
    ...backgroundTokens(theme.background, mode, p.bg, imageSize),
  }
  const font = theme.typography?.accentFont
  if (font) tokens['--scene-font-accent'] = FONT_STACKS[font]
  const weight = theme.typography?.headingWeight
  if (weight) tokens['--scene-heading-weight'] = String(weight)
  return tokens
}

/** The one heading gradient (display type, letter titles, the layouts' --world-gold-gradient): two AA-checked stops. */
const HEADING_GRADIENT =
  'linear-gradient(100deg, var(--scene-heading-1) 0%, var(--scene-heading-2) 50%, var(--scene-heading-1) 100%)'
const SCENE_DERIVED = Object.fromEntries(Object.entries(DERIVED_TOKENS).map(([name, value]) => [`--${name}`, value]))

/**
 * The site tokens (themes/tokens.ts) a chapter's theme takes over inside its scope, so the text, cards, buttons, paper,
 * letters, lightbox and chips follow the theme in the current mode. Written inline on the scope element only, next to
 * the `--scene-*` values they read; the site tokens outside are untouched. The derived site tokens are redeclared so
 * they resolve against these (a custom property resolves its var()s where it is declared). Muted paper text is the
 * engine's AA-checked muted colour rather than the plain 72% mix, and `--accent` (links, button fills) is the accent
 * nudged until it reads as text; the heading gradient's stops are the accents nudged the same way.
 */
export const SCENE_SITE_TOKENS: Readonly<SceneTokens> = {
  '--bg': 'var(--scene-bg)',
  '--bg-2': 'var(--scene-bg-alt)',
  '--surface': 'var(--scene-surface)',
  '--surface-glass': 'color-mix(in srgb, var(--scene-surface) 78%, transparent)',
  '--text': 'var(--scene-text)',
  '--text-muted': 'var(--scene-text-muted)',
  '--text-on-accent': 'var(--scene-on-accent)',
  '--accent': 'var(--scene-accent-ink)',
  '--accent-2': 'var(--scene-accent-2)',
  '--focus': 'var(--scene-accent-ink)',
  '--display-gradient': HEADING_GRADIENT,
  '--gold-gradient': HEADING_GRADIENT,
  '--glow': 'color-mix(in srgb, var(--scene-glow) 38%, transparent)',
  '--gold-glow': 'color-mix(in srgb, var(--scene-glow) 45%, transparent)',
  '--line': 'color-mix(in srgb, var(--scene-text) 14%, transparent)',
  '--line-strong': 'color-mix(in srgb, var(--scene-text) 32%, transparent)',
  '--paper': 'var(--scene-surface)',
  '--paper-ink': 'var(--scene-text)',
  '--paper-line': 'color-mix(in srgb, var(--scene-text) 16%, transparent)',
  '--night': 'var(--scene-night)',
  '--night-2': 'var(--scene-night-2)',
  '--night-ink': 'var(--scene-night-ink)',
  ...SCENE_DERIVED,
  '--paper-ink-muted': 'var(--scene-text-muted)',
}

/** Every token the scope element carries for `theme`: its `--scene-*` values, the site tokens and the heading face. */
export function scopeTokens(theme: ThemeDefinition, mode: Mode, imageSize: MediaSize = 'full'): SceneTokens {
  const heading: SceneTokens = theme.typography?.accentFont ? { '--font-heading': 'var(--scene-font-accent)' } : {}
  return { ...SCENE_SITE_TOKENS, ...heading, ...themeTokens(theme, mode, imageSize) }
}

/** Names the engine owns on a scope (what it may remove again): `--scene-*`, the site tokens and the heading face. */
export function isScopeToken(name: string): boolean {
  return name.startsWith('--scene-') || name === '--font-heading' || name in SCENE_SITE_TOKENS
}

/** The colour tokens only (what a morph tweens). */
export function colourTokens(tokens: SceneTokens): SceneTokens {
  return Object.fromEntries(SCENE_COLOUR_PROPS.filter((name) => name in tokens).map((name) => [name, tokens[name]!]))
}

/** Canvas cannot read var(): the ambient layers get their colours resolved from the theme. */
export function ambientColours(theme: ThemeDefinition, mode: Mode): { accent: string; accent2: string; glow: string } {
  const p = theme.palette[mode]
  return { accent: theme.ambient.color?.[mode] ?? p.glow, accent2: p.accent, glow: p.glow }
}
