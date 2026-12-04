import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DERIVED_TOKENS } from '../../../themes/siteTokens'
import { TEXT_PAIRS } from '../../../themes/tokens'
import {
  ambientColours,
  colourTokens,
  FONT_STACKS,
  gradientCss,
  gradientTemplate,
  isScopeToken,
  SCENE_SITE_TOKENS,
  SCENE_STOPS,
  scopeTokens,
  themeTokens,
} from './cssFromTheme'
import { FONT_IDS, sceneThemeSchema, themeDefinitionSchema, type ThemeDefinition } from './schema'

const DIR = new URL('../../../../../backend/src/main/resources/scenes/themes/', import.meta.url)
const BUILT_INS = readdirSync(DIR)
  .filter((name) => name.endsWith('.json'))
  .map((name) => sceneThemeSchema.parse(JSON.parse(readFileSync(new URL(name, DIR), 'utf8'))))
const byId = (id: string) => BUILT_INS.find((t) => t.id === id)!.definition

/** A minimal valid theme, overridable per test (always re-parsed, so the input is exactly what zod accepts). */
function theme(over: Record<string, unknown> = {}): ThemeDefinition {
  const look = { bg: '#fff', bgAlt: '#eee', surface: '#ffffff', accent: 'rgb(200, 10, 20)', accent2: '#123456', text: '#111', glow: 'rgba(1, 2, 3, 0.5)' }
  return themeDefinitionSchema.parse({
    palette: { light: look, dark: { ...look, bg: '#000' } },
    background: { type: 'solid', value: { light: '#fafafa', dark: '#050505' } },
    ambient: { layer: 'none', density: 0, speed: 0 },
    overlays: [],
    defaultTransition: 'crossfade',
    motion: 'low',
    ...over,
  })
}

const gradient = (kind: string, angle: number, stops: [string, number][]) => ({
  kind,
  angle,
  stops: stops.map(([color, at]) => ({ color, at })),
})

describe('gradientCss', () => {
  it('builds linear, radial and conic gradients from {kind, angle, stops}', () => {
    expect(gradientCss(gradient('linear', 160, [['#121834', 0], ['#5c3a44', 100]]) as never)).toBe(
      'linear-gradient(160deg, #121834 0%, #5c3a44 100%)',
    )
    expect(gradientCss(gradient('radial', 90, [['#abc', 0], ['rgb(1, 2, 3)', 60]]) as never)).toBe(
      'radial-gradient(circle at 50% 50%, #abc 0%, rgb(1, 2, 3) 60%)',
    )
    expect(gradientCss(gradient('conic', 0, [['#aabbccdd', 10], ['rgba(0, 0, 0, 0.5)', 90]]) as never)).toBe(
      'conic-gradient(from 0deg at 50% 50%, #aabbccdd 10%, rgba(0, 0, 0, 0.5) 90%)',
    )
  })

  it('draws the template from the stop tokens so a morph can tween them', () => {
    expect(gradientTemplate(gradient('linear', 360, [['#000', 0], ['#111', 50], ['#222', 100]]) as never)).toBe(
      'linear-gradient(360deg, var(--scene-stop-0) 0%, var(--scene-stop-1) 50%, var(--scene-stop-2) 100%)',
    )
  })
})

describe('themeTokens', () => {
  it('writes the palette side the mode picks, and only --scene-* names', () => {
    const t = theme()
    const light = themeTokens(t, 'light')
    const dark = themeTokens(t, 'dark')
    expect(light['--scene-bg']).toBe('#fff')
    expect(dark['--scene-bg']).toBe('#000')
    expect(light['--scene-accent']).toBe('rgb(200, 10, 20)')
    expect(Object.keys(light).every((name) => name.startsWith('--scene-'))).toBe(true)
  })

  it('pads the gradient stops to eight with the last colour', () => {
    const t = theme({
      background: {
        type: 'gradient',
        value: {
          light: gradient('linear', 10, [['#010101', 0], ['#020202', 100]]),
          dark: gradient('radial', 10, [['#030303', 0], ['#040404', 100]]),
        },
      },
    })
    const tokens = themeTokens(t, 'light')
    expect(tokens['--scene-background']).toBe('linear-gradient(10deg, var(--scene-stop-0) 0%, var(--scene-stop-1) 100%)')
    const stops = Array.from({ length: SCENE_STOPS }, (_, i) => tokens[`--scene-stop-${i}`])
    expect(stops).toEqual(['#010101', ...Array(SCENE_STOPS - 1).fill('#020202')])
  })

  it('solid: no image, every stop is the colour', () => {
    const tokens = themeTokens(theme(), 'dark')
    expect(tokens['--scene-background']).toBe('none')
    expect(tokens['--scene-stop-0']).toBe('#050505')
    expect(tokens['--scene-stop-7']).toBe('#050505')
  })

  it('image: our own media URL for the id (never a free URL), the palette bg underneath', () => {
    const t = theme({ background: { type: 'image', value: { light: '01K6G2V8Q3N7X4B2C9D5E1WA01', dark: '01K6G2V8Q3N7X4B2C9D5E1WA02' } } })
    const tokens = themeTokens(t, 'dark', 'medium')
    expect(tokens['--scene-background']).toBe('url("/api/media/01K6G2V8Q3N7X4B2C9D5E1WA02/medium")')
    expect(tokens['--scene-stop-0']).toBe('#000')
  })

  it('ambient colour overrides the glow; typography only when set', () => {
    const plain = themeTokens(theme(), 'light')
    expect(plain['--scene-ambient']).toBe('rgba(1, 2, 3, 0.5)')
    expect(plain['--scene-font-accent']).toBeUndefined()
    expect(plain['--scene-heading-weight']).toBeUndefined()

    const styled = themeTokens(
      theme({
        ambient: { layer: 'snow', density: 1, speed: 3, color: { light: '#0f0', dark: '#f00' } },
        typography: { accentFont: 'system-mono', headingWeight: 900 },
      }),
      'dark',
    )
    expect(styled['--scene-ambient']).toBe('#f00')
    expect(styled['--scene-font-accent']).toBe(FONT_STACKS['system-mono'])
    expect(styled['--scene-heading-weight']).toBe('900')
  })

  it('has a stack for every font id', () => {
    for (const id of FONT_IDS) expect(FONT_STACKS[id]).toMatch(/\w/)
  })

  it.each(BUILT_INS.map((t) => [t.id, t.definition] as const))(
    'builds every token for built-in %s in both modes, with no free text',
    (_id, def) => {
      for (const mode of ['light', 'dark'] as const) {
        const tokens = themeTokens(def, mode)
        for (const value of Object.values(tokens)) expect(value).not.toMatch(/[;{}<>]|url\((?!"\/api\/media\/)/)
        expect(Object.keys(colourTokens(tokens))).toHaveLength(16 + SCENE_STOPS)
      }
    },
  )
})

describe('scopeTokens', () => {
  it('takes over every site token that carries text, and only through the --scene-* values', () => {
    for (const [fg, bg] of TEXT_PAIRS) {
      expect(SCENE_SITE_TOKENS[`--${fg}`], fg).toMatch(/var\(--scene-/)
      expect(SCENE_SITE_TOKENS[`--${bg}`], bg).toMatch(/var\(--scene-/)
    }
    expect(SCENE_SITE_TOKENS['--text-muted']).toBe('var(--scene-text-muted)')
    expect(SCENE_SITE_TOKENS['--display-gradient']).toContain('var(--scene-heading-2)')
    expect(SCENE_SITE_TOKENS['--gold-gradient']).toBe(SCENE_SITE_TOKENS['--display-gradient'])
    expect(SCENE_SITE_TOKENS['--focus']).toBe('var(--scene-accent-ink)')
    expect(SCENE_SITE_TOKENS['--surface']).toBe('var(--scene-surface)')
  })

  it('redeclares the derived site tokens so they resolve inside the scope', () => {
    for (const name of Object.keys(DERIVED_TOKENS)) expect(SCENE_SITE_TOKENS[`--${name}`], name).toBeDefined()
    expect(SCENE_SITE_TOKENS['--scrim-strong']).toBe(DERIVED_TOKENS['scrim-strong'])
  })

  it('night surfaces take the dark look in both modes', () => {
    const t = byId('love-letter')
    for (const mode of ['light', 'dark'] as const) {
      const tokens = themeTokens(t, mode)
      expect(tokens['--scene-night']).toBe(t.palette.dark.bg)
      expect(tokens['--scene-night-ink']).toBe(t.palette.dark.text)
    }
  })

  it('the heading face follows the accent font only when the theme sets one', () => {
    expect(scopeTokens(byId('aurora-night'), 'dark')['--font-heading']).toBe('var(--scene-font-accent)')
    expect(scopeTokens(theme(), 'dark')['--font-heading']).toBeUndefined()
    expect(Object.keys(scopeTokens(byId('aurora-night'), 'light')).every(isScopeToken)).toBe(true)
    expect(isScopeToken('--world-accent')).toBe(false)
  })
})

describe('ambientColours', () => {
  it('uses the ambient colour when set, else the glow', () => {
    expect(ambientColours(byId('twilight-blend'), 'dark').accent).toBe('#f0c4b8')
    expect(ambientColours(theme(), 'light')).toEqual({ accent: 'rgba(1, 2, 3, 0.5)', accent2: 'rgb(200, 10, 20)', glow: 'rgba(1, 2, 3, 0.5)' })
  })
})
