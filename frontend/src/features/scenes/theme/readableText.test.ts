import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrastRatio } from '../../../styles/contrast'
import { SCENE_SITE_TOKENS, themeTokens } from './cssFromTheme'
import { AA, accentInk, alphaOf, hexOf, mixHex, mutedText, onAccent, over, readableText, rgbOf, textTones } from './readableText'
import { sceneThemeSchema, type ThemeDefinition } from './schema'

const DIR = new URL('../../../../../backend/src/main/resources/scenes/themes/', import.meta.url)
const BUILT_INS = readdirSync(DIR)
  .filter((name) => name.endsWith('.json'))
  .map((name) => sceneThemeSchema.parse(JSON.parse(readFileSync(new URL(name, DIR), 'utf8'))))
const MODES = ['light', 'dark'] as const
const CASES = BUILT_INS.flatMap((t) => MODES.map((mode) => [t.id, mode, t.definition] as const))

/** Every tone text sits on in the chapter: bg, bgAlt, surface and the background's own colours. */
function tonesOf(def: ThemeDefinition, mode: (typeof MODES)[number]): string[] {
  const bg = def.background
  const extra = bg.type === 'gradient' ? bg.value[mode].stops.map((s) => s.color) : bg.type === 'solid' ? [bg.value[mode]] : []
  return textTones(def.palette[mode], extra)
}

/** The engine's value of every --scene-* token a site token reads, e.g. the two stops of --display-gradient. */
function resolved(def: ThemeDefinition, mode: (typeof MODES)[number], site: string): string[] {
  const tokens = themeTokens(def, mode)
  const names = [...SCENE_SITE_TOKENS[site]!.matchAll(/var\((--scene-[a-z0-9-]+)\)/g)].map((m) => m[1]!)
  return [...new Set(names)].map((name) => tokens[name]!)
}

const white = { bg: '#ffffff', bgAlt: '#ffffff', surface: '#ffffff', accent: '#b3122f', accent2: '#000000', text: '#111111', glow: '#000000' }

describe('colour helpers', () => {
  it('reads hex and rgb() alike, alpha apart', () => {
    expect(rgbOf('#abc')).toEqual([170, 187, 204])
    expect(rgbOf('#102030')).toEqual([16, 32, 48])
    expect(rgbOf('#10203080')).toEqual([16, 32, 48])
    expect(rgbOf('rgba(1, 2, 3, 0.5)')).toEqual([1, 2, 3])
    expect(alphaOf('rgba(1, 2, 3, 0.5)')).toBe(0.5)
    expect(alphaOf('#00000080')).toBeCloseTo(0.502)
    expect(alphaOf('#000')).toBe(1)
    // the schema allows rgba() without an alpha: the blue channel is not an alpha
    expect(alphaOf('rgba(10, 20, 30)')).toBe(1)
    expect(over('rgba(10, 20, 30)', '#ffffff')).toBe('#0a141e')
    expect(hexOf([255, 0, 7.6])).toBe('#ff0008')
  })

  it('mixes like color-mix(in srgb, a p%, b), and composites a translucent colour over the page', () => {
    expect(mixHex('#ffffff', '#000000', 50)).toBe('#808080')
    expect(mixHex('#ff0000', 'rgb(0, 0, 255)', 100)).toBe('#ff0000')
    expect(over('rgba(0, 0, 0, 0.5)', '#ffffff')).toBe('#808080')
    expect(textTones({ ...white, surface: 'rgba(0, 0, 0, 0.5)' }, ['#00000000'])).toEqual(['#ffffff', '#ffffff', '#808080', '#ffffff'])
  })
})

// Inside a chapter the site text tokens follow the theme (cssFromTheme.ts, SCENE_SITE_TOKENS). Each must stay readable
// on every tone of every built-in, in both modes: the values checked are the ones the engine writes.
describe.each(CASES)('%s (%s)', (_id, mode, def) => {
  const tones = tonesOf(def, mode)
  const tokens = themeTokens(def, mode)

  it.each(['--scene-text', '--scene-text-muted', '--scene-accent-ink'])('%s passes AA on every tone', (name) => {
    for (const tone of tones) expect(contrastRatio(tokens[name]!, tone), `${tokens[name]} on ${tone}`).toBeGreaterThanOrEqual(AA)
  })

  it('both heading-gradient stops pass AA on every tone', () => {
    const stops = resolved(def, mode, '--display-gradient')
    expect(stops).toHaveLength(2)
    for (const stop of stops)
      for (const tone of tones) expect(contrastRatio(stop, tone), `${stop} on ${tone}`).toBeGreaterThanOrEqual(AA)
  })

  it('the text on an accent button passes AA on the button fill', () => {
    const ink = tokens['--scene-on-accent']!
    const fill = tokens['--scene-accent-ink']!
    expect(contrastRatio(ink, fill), `${ink} on ${fill}`).toBeGreaterThanOrEqual(AA)
  })
})

describe('exact values', () => {
  it('muted text is a real mix toward the background when there is room, else the text', () => {
    const roomy = { ...white, accent: '#000000', text: '#000000' }
    expect(mutedText(roomy)).toBe(mixHex('#000000', '#ffffff', 70))
    expect(mutedText({ ...roomy, text: '#767676' })).toBe('#767676') // 4.54:1 on white: no room to fade
  })

  it('a readable accent stays as it is; a faint one is mixed toward the TEXT (never the page)', () => {
    expect(accentInk(white)).toBe('#b3122f')
    const ink = accentInk({ ...white, accent: '#ff9db0' })
    expect(ink).not.toBe('#ff9db0')
    expect(ink).not.toBe('#111111')
    expect(ink).toBe(mixHex('#ff9db0', '#111111', 60))
    expect(contrastRatio(ink, '#ffffff')).toBeGreaterThanOrEqual(AA)
    expect(contrastRatio(mixHex('#ff9db0', '#111111', 64), '#ffffff')).toBeLessThan(AA) // 60% is the faintest that passes
  })

  it('on an accent fill, the stronger of the palette bg and text: the bg when it reads', () => {
    expect(onAccent(white)).toBe('#ffffff') // white on #b3122f: 6.6; #111111 on it: 2.9
    expect(onAccent({ ...white, bg: '#fdf6e3', bgAlt: '#fdf6e3', surface: '#fdf6e3', accent: '#7a1022', text: '#222222' })).toBe('#fdf6e3')
  })

  it('a palette where nothing reads still gets readable text and a readable button', () => {
    // mid grey everywhere: the text falls back to black, the accent is pulled toward it, the button text reads on it
    const grey = { bg: '#777777', bgAlt: '#777777', surface: '#777777', accent: '#787878', accent2: '#000000', text: '#7a7a7a', glow: '#000000' }
    expect(readableText(grey)).toBe('#000000')
    expect(contrastRatio(onAccent(grey), accentInk(grey))).toBeGreaterThanOrEqual(AA)
  })

  it('text that fails a tone falls back to black or white', () => {
    expect(readableText({ ...white, text: '#999999' })).toBe('#000000')
    expect(readableText({ ...white, bg: '#101010', bgAlt: '#101010', surface: '#101010', text: '#333333' })).toBe('#ffffff')
    expect(readableText(white, textTones(white, ['#ffffff']))).toBe('#111111')
  })
})
