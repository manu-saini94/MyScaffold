import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrastReport, type ContrastReport, type ModeReport } from './contrastReport'
import { sceneThemeSchema, themeDefinitionSchema, type ThemeDefinition } from './schema'
import { rememberVideoTones } from '../wallpapers/videos'

// backend/src/test/resources/contrast-parity.json holds this report for the built-ins and for a few crafted themes
// that reach the paths the built-ins never do. ThemeContrastTest pins the Java mirror to the same file, so the
// server's check and the editor's cannot drift apart. Regenerate it with UPDATE_CONTRAST_PARITY=1 after a deliberate
// change to readableText.ts (and port the change to ThemeContrast.java).
const FILE = new URL('../../../../../backend/src/test/resources/contrast-parity.json', import.meta.url)
const THEMES = new URL('../../../../../backend/src/main/resources/scenes/themes/', import.meta.url)

const round = (n: number) => Math.round(n * 1e6) / 1e6

function compactMode(m: ModeReport) {
  return {
    tones: m.tones.map((t) => `${t.name} ${t.colour}`),
    roles: Object.fromEntries(
      m.roles.map((r) => [r.role, { own: r.own, used: r.used, change: r.change, ratios: r.against.map((a) => round(a.ratio)) }]),
    ),
    readable: m.readable,
  }
}

const compact = (r: ContrastReport) => ({ light: compactMode(r.light), dark: compactMode(r.dark), unreadable: r.unreadable })

function builtIns() {
  return readdirSync(THEMES)
    .filter((n) => n.endsWith('.json'))
    .sort()
    .map((n) => sceneThemeSchema.parse(JSON.parse(readFileSync(new URL(n, THEMES), 'utf8'))))
}

type Palette = ThemeDefinition['palette']['light']
const BASE = builtIns().find((t) => t.id === 'minimal-blush')!.definition
const withPalette = (light: Partial<Palette>, dark: Partial<Palette> = {}): ThemeDefinition => ({
  ...BASE,
  palette: { light: { ...BASE.palette.light, ...light }, dark: { ...BASE.palette.dark, ...dark } },
})

const VIDEO_SOFT = '01JD3X5W8E2R7T9Y4V6H0Q1P2A'
const VIDEO_DUSK = '01JD3X5W8E2R7T9Y4V6H0Q1P2B'
const VIDEO_WHITE = '01JD3X5W8E2R7T9Y4V6H0Q1P2C'
const VIDEO_UNKNOWN = '01JD3X5W8E2R7T9Y4V6H0Q1P2D'
/** The uploaded videos the crafted themes show, with their sampled tones (ThemeContrastTest reads the same map). */
const VIDEOS: Record<string, string[]> = {
  [VIDEO_SOFT]: ['#f4e1e6', '#fbf3f5', '#e9d2d9'],
  [VIDEO_DUSK]: ['#2a1d24', '#3a2830', '#22171d'],
  [VIDEO_WHITE]: ['#ffffff', '#ffffff', '#ffffff'],
}
rememberVideoTones(Object.entries(VIDEOS).map(([id, tones]) => ({ id, tones })))

/**
 * Themes built to reach what no built-in does: replaced text, an unreadable mode (where the button text falls back
 * too: with a readable page it never can, since the fill reads on the page), translucent gradient stops in both
 * notations, 3-digit hex, an accent that falls all the way back to the text, and rgba() written without an alpha.
 */
const SYNTHETIC: Record<string, ThemeDefinition> = {
  'text-replaced': withPalette({ text: '#bbbbbb' }),
  // a mid-grey page beside a black surface: white text is the better choice yet fails (3.95:1), the fill has to fall
  // back to that text, and neither the page nor the text reads on it, so the button text falls back to black
  'unreadable-dark': withPalette({}, { bg: '#808080', bgAlt: '#808080', surface: '#000000' }),
  'alpha-stops': {
    ...BASE,
    background: {
      type: 'gradient',
      value: {
        light: { kind: 'linear', angle: 90, stops: [{ color: 'rgba(20, 30, 40, 0.5)', at: 0 }, { color: '#00000080', at: 100 }] },
        dark: { kind: 'radial', angle: 0, stops: [{ color: 'rgba(255, 255, 255, 0.25)', at: 0 }, { color: '#ffffff40', at: 100 }] },
      },
    },
  },
  'short-hex': withPalette({ text: '#123', accent: '#f0a', bgAlt: '#fef' }),
  'accent-replaced': {
    ...withPalette({ bg: '#ffffff', bgAlt: '#ffffff', surface: '#ffffff', text: '#767676', accent: '#ffffff', accent2: '#fefefe' }),
    background: { type: 'solid', value: { light: '#ffffff', dark: BASE.palette.dark.bg } },
  },
  // rgba() without an alpha on a tone that is composited onto the page: it must stay opaque
  'rgba-no-alpha': withPalette({ surface: 'rgba(240, 236, 235)', accent: 'rgba(170, 40, 60)' }),
  // live wallpapers: each mode's wash (the server's own copy of the catalogue) counts as background tones
  'live-washes': { ...BASE, background: { type: 'live', value: { light: 'rose-garden', dark: 'lantern-festival' } } },
  // a black page under a pale wash: neither black nor white text reads on both, so the 422 rule holds for live too
  'live-unreadable': {
    ...withPalette({ bg: '#000000', bgAlt: '#000000', surface: '#000000' }),
    background: { type: 'live', value: { light: 'sakura-spring', dark: 'starry-vines' } },
  },
  // uploaded videos (VIDEOS above): their sampled tones count through the veil, at VIDEO_SHOW over the page
  'live-video': { ...BASE, background: { type: 'live', value: { light: `video:${VIDEO_SOFT}`, dark: `video:${VIDEO_DUSK}` } } },
  // a white video over the dark page: no text reads on both, so the 422 rule holds for videos too
  'live-video-unreadable': { ...BASE, background: { type: 'live', value: { light: `video:${VIDEO_SOFT}`, dark: `video:${VIDEO_WHITE}` } } },
  // a video the server has not got counts no tones (its slot shows the page colour)
  'live-video-unknown': { ...BASE, background: { type: 'live', value: { light: `video:${VIDEO_UNKNOWN}`, dark: 'jasmine-night' } } },
}

const role = (r: ContrastReport, mode: 'light' | 'dark', name: string) => r[mode].roles.find((x) => x.role === name)!

describe('contrast parity with the server', () => {
  const computed = Object.fromEntries(builtIns().map((t) => [t.id, compact(contrastReport(t.definition))]))
  const synthetic = Object.fromEntries(
    Object.entries(SYNTHETIC).map(([name, definition]) => [name, { definition, report: compact(contrastReport(definition)) }]),
  )

  if (process.env.UPDATE_CONTRAST_PARITY === '1') {
    writeFileSync(FILE, `${JSON.stringify({ themes: computed, synthetic, videos: VIDEOS }, null, 2)}\n`)
  }

  it('covers the 28 built-ins, none unreadable', () => {
    expect(Object.keys(computed)).toHaveLength(28)
    expect(Object.values(computed).filter((t) => t.unreadable)).toEqual([])
  })

  // the engine would repair a weak colour; a new built-in must not need repairing
  it.each([
    'royal-peacock', 'marigold-mandap', 'mehndi-night', 'lavender-dusk', 'emerald-forest', 'midnight-roses', 'desert-dunes',
    'blue-pottery',
  ])('%s: text, links, headings and buttons keep their own colours in light and dark', (id) => {
    const report = contrastReport(builtIns().find((t) => t.id === id)!.definition)
    expect(report.warnings.filter((w) => w.role !== 'muted')).toEqual([])
    expect(report.unreadable).toBe(false)
  })

  it('the crafted themes are valid themes, and each reaches the path it was built for', () => {
    for (const definition of Object.values(SYNTHETIC)) expect(themeDefinitionSchema.safeParse(definition).success).toBe(true)
    const report = (name: string) => contrastReport(SYNTHETIC[name]!)
    expect(role(report('text-replaced'), 'light', 'text').change).toBe('replaced')
    expect(report('unreadable-dark').unreadable).toBe(true)
    expect(role(report('unreadable-dark'), 'dark', 'button').change).toBe('replaced')
    expect(report('alpha-stops').light.tones.slice(3).map((t) => t.colour)).toEqual(['#888a8f', '#7d7b7a'])
    expect(role(report('short-hex'), 'light', 'text').own).toBe('#112233')
    expect(role(report('accent-replaced'), 'light', 'link').change).toBe('replaced')
    expect(role(report('rgba-no-alpha'), 'light', 'link').own).toBe('#aa283c')
    expect(report('rgba-no-alpha').light.tones[2]).toEqual({ name: 'surface', colour: '#f0eceb' })
    expect(report('live-washes').dark.tones.slice(3).map((t) => t.name)).toEqual(['wallpaper 1', 'wallpaper 2', 'wallpaper 3'])
    expect(report('live-washes').unreadable).toBe(false)
    expect(report('live-unreadable').unreadable).toBe(true)
    expect(report('live-unreadable').light.readable).toBe(false)
    expect(report('live-video').unreadable).toBe(false)
    expect(report('live-video').light.tones.slice(3).map((t) => t.name)).toEqual(['wallpaper 1', 'wallpaper 2', 'wallpaper 3'])
    expect(report('live-video-unreadable').dark.readable).toBe(false)
    expect(report('live-video-unknown').light.tones).toHaveLength(3)
  })

  it('matches the shared fixture exactly (ratios to 6 decimals)', () => {
    const fixture = JSON.parse(readFileSync(FILE, 'utf8')) as { themes: unknown; synthetic: unknown; videos: unknown }
    expect(computed).toEqual(fixture.themes)
    expect(synthetic).toEqual(fixture.synthetic)
    expect(fixture.videos).toEqual(VIDEOS)
  })
})
