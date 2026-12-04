import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { sceneThemeSchema, themeDefinitionSchema } from './schema'

const THEMES = new URL('../../../../../backend/src/main/resources/scenes/themes/', import.meta.url)

type Json = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any -- tests break shapes on purpose

/** A fresh, valid definition (twilight-blend: gradient background, ambient colour and params) to break one rule at a time. */
function theme(id = 'twilight-blend'): Json {
  return (JSON.parse(readFileSync(new URL(`${id}.json`, THEMES), 'utf8')) as { definition: Json }).definition
}

function issues(value: unknown): string[] {
  const result = themeDefinitionSchema.safeParse(value)
  return result.success ? [] : result.error.issues.map((i) => i.path.join('.'))
}

describe('theme schema', () => {
  it('accepts a complete theme', () => {
    expect(issues(theme())).toEqual([])
    expect(sceneThemeSchema.safeParse({ id: 'twilight-blend', name: 'Twilight', definition: theme() }).success).toBe(true)
  })

  it('needs the dark look as well as the light one (decision D7)', () => {
    const noDark = theme()
    delete noDark.palette.dark
    expect(issues(noDark)).toEqual(['palette.dark'])

    const noLightBackground = theme()
    delete noLightBackground.background.value.light
    expect(issues(noLightBackground)).toEqual(['background.value.light'])

    const halfAmbient = theme()
    delete halfAmbient.ambient.color.dark
    expect(issues(halfAmbient)).toEqual(['ambient.color.dark'])

    const noAmbientColour = theme()
    delete noAmbientColour.ambient.color
    expect(issues(noAmbientColour)).toEqual([])
  })

  it('has exactly the spec palette keys (no stored muted text)', () => {
    const missing = theme()
    delete missing.palette.light.glow
    expect(issues(missing)).toEqual(['palette.light.glow'])
    const extra = theme()
    extra.palette.dark.muted = '#999999'
    expect(issues(extra)).toEqual(['palette.dark'])
  })

  it.each(['#fff', '#A1b2C3', '#a1b2c3d4', 'rgb(1, 2, 3)', 'rgba(0, 0, 0, 0.5)'])('takes the colour %s', (colour) => {
    const t = theme()
    t.palette.light.accent = colour
    expect(issues(t)).toEqual([])
  })

  it.each([
    'red',
    '#12345',
    'rgb(256, 0, 0)',
    'hsl(0, 50%, 50%)',
    'var(--accent)',
    'url(https://x.test/a.png)',
    '#fff;background:url(x)',
    'rgba(0,0,0,2)',
    '',
  ])('refuses %j as a colour', (colour) => {
    const t = theme()
    t.palette.dark.text = colour
    expect(issues(t)).toEqual(['palette.dark.text'])
  })

  it('refuses unknown fields, top-level params and video backgrounds', () => {
    expect(issues({ ...theme(), css: 'body{}' })).toEqual([''])
    expect(issues({ ...theme(), params: { x: 1 } })).toEqual([''])
    const video = theme()
    video.background.type = 'video'
    expect(issues(video)).toEqual(['background.type'])
  })

  it('shapes each background side by its type', () => {
    const solid = theme('minimal-blush')
    expect(issues(solid)).toEqual([])
    solid.background.value.dark = 'url(x)'
    expect(issues(solid)).toEqual(['background.value.dark'])

    const image = theme('minimal-blush')
    image.background = { type: 'image', value: { light: '01K6G2V8Q3N7X4B2C9D5E1WA01', dark: 'https://x.test/a.jpg' } }
    expect(issues(image)).toEqual(['background.value.dark'])

    const notAGradient = theme()
    notAGradient.background.value.light = '#ffffff'
    expect(issues(notAGradient)).toEqual(['background.value.light'])

    const oneStop = theme()
    oneStop.background.value.light.stops = oneStop.background.value.light.stops.slice(0, 1)
    expect(issues(oneStop)).toEqual(['background.value.light.stops'])

    const animatedSolid = theme('minimal-blush')
    animatedSolid.background.animateGradient = true
    expect(issues(animatedSolid)).toEqual(['background.animateGradient'])
  })

  it('keeps closed lists closed and numbers in range', () => {
    const font = theme()
    font.typography.accentFont = 'Comic Sans'
    expect(issues(font)).toEqual(['typography.accentFont'])
    const cursor = theme()
    cursor.cursor = 'url(evil.cur)'
    expect(issues(cursor)).toEqual(['cursor'])
    const fx = theme()
    fx.overlays[0].fx = 'light-leak'
    expect(issues(fx)).toEqual(['overlays.0.fx'])
    const ms = theme()
    ms.defaultTransitionMs = 1200.5
    expect(issues(ms)).toEqual(['defaultTransitionMs'])
    const nested = theme()
    nested.defaultTransition = { id: 'portal', durationMs: 1200 }
    expect(issues(nested)).toEqual(['defaultTransition'])
    const density = theme()
    density.ambient.density = '0.5'
    expect(issues(density)).toEqual(['ambient.density'])
    const motion = theme()
    motion.motion = 'full'
    expect(issues(motion)).toEqual(['motion'])
    const twice = theme()
    twice.overlays = [...twice.overlays, twice.overlays[0]]
    expect(issues(twice)).toEqual(['overlays'])
  })

  it('lets the optional parts be left out', () => {
    const t = theme()
    delete t.typography
    delete t.cursor
    delete t.defaultTransitionMs
    expect(issues(t)).toEqual([])
  })

  it('takes only a bundled same-origin song for audio, never an external URL (no third-party requests)', () => {
    const ok = theme()
    ok.audio = { src: '/assets/music/our-song.mp3', volume: 0.6, loop: true }
    expect(issues(ok)).toEqual([])
    const refused = [
      'https://x.test/a.mp3', 'https://cdn.example.com/song.ogg', '//x.test/a.mp3', 'http://x.test/a.mp3', 'javascript:alert(1)',
      '/assets/music/../a.mp3', '/api/media/x/full', '/assets/music/a.mp3?x=1', 'https://u@x.test/a',
    ]
    for (const src of refused) {
      const bad = theme()
      bad.audio = { src, volume: 0.6, loop: true }
      expect(issues(bad)).toEqual(['audio.src'])
    }
  })

  it('bounds ambient params to numbers, booleans and short plain text', () => {
    const ok = theme()
    ok.ambient.params = { wind: -0.25, on: false, label: 'by-month, 2:1 #3' }
    expect(issues(ok)).toEqual([])
    const bad: Json[] = [
      { nested: { x: 1 } },
      { style: 'red; background: url(x)' },
      { long: 'x'.repeat(65) },
      { big: 1e7 },
      { 'Bad-Key': 1 },
      Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`k${i}`, i])),
    ]
    for (const params of bad) {
      const t = theme()
      t.ambient.params = params
      expect(issues(t)[0]).toMatch(/^ambient\.params/)
    }
  })
})
