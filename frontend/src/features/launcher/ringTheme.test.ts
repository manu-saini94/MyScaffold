import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { compile } from 'sass'
import { describe, expect, it } from 'vitest'
import { COLOR } from '../scenes/schemaShared'
import { CURSOR_IDS, SCENE_AMBIENT_IDS } from '../scenes/theme/schema'
import { ORB_COLOUR, readOrbRing, ringStyle } from './ringTheme'

const THEMES = new URL('../../../../backend/src/main/resources/scenes/themes/', import.meta.url)
const builtIns = readdirSync(THEMES)
  .filter((n) => n.endsWith('.json'))
  .map((n) => JSON.parse(readFileSync(new URL(n, THEMES), 'utf8')) as { id: string; definition: Record<string, unknown> })

const theme = (ambient: string, cursor?: string) => ({
  definition: {
    palette: {
      light: { accent: '#111111', accent2: '#222222', glow: '#333333' },
      dark: { accent: '#aaaaaa', accent2: '#bbbbbb', glow: '#cccccc' },
    },
    ambient: { layer: ambient },
    cursor,
  },
})

describe('readOrbRing', () => {
  it('takes the ring colours from the palette, per mode', () => {
    const ring = readOrbRing(theme('petals'), '#999999')
    expect(ring.light).toEqual({ a: '#111111', b: '#222222', motif: '#333333', glow: '#333333' })
    expect(ring.dark).toEqual({ a: '#aaaaaa', b: '#bbbbbb', motif: '#cccccc', glow: '#cccccc' })
  })

  it('the ambient colour override wins for the motif', () => {
    const t = theme('petals')
    const ring = readOrbRing(
      { definition: { ...t.definition, ambient: { layer: 'petals', color: { light: '#d9607e', dark: 'rgb(1, 2, 3)' } } } },
      null,
    )
    expect(ring.light?.motif).toBe('#d9607e')
    expect(ring.dark?.motif).toBe('rgb(1, 2, 3)')
    expect(ring.light?.glow).toBe('#333333')
  })

  it.each<[string, string | undefined, string, string | null]>([
    ['petals', 'trail-sparkles', 'petal', 'sparkle'],
    ['petals', 'trail-hearts', 'petal', 'heart'],
    ['hearts', 'trail-hearts', 'heart', null],
    ['starfield', 'glow', 'sparkle', null],
    ['snow', undefined, 'snow', null],
    ['isles', undefined, 'leaf', null],
    ['lanterns', undefined, 'lantern', null],
    ['fireflies', undefined, 'firefly', null],
    ['glass-rain', undefined, 'rain', null],
    ['none', 'trail-hearts', 'heart', null],
    ['dust', 'trail-sparkles', 'sparkle', null],
    ['none', 'none', 'dot', null],
    ['something-new', undefined, 'dot', null],
    ['toString', 'constructor', 'dot', null],
  ])('ambient %s with cursor %s decorates with %s (+ %s)', (ambient, cursor, motif, companion) => {
    const ring = readOrbRing(theme(ambient, cursor), null)
    expect([ring.motif, ring.companion]).toEqual([motif, companion])
  })

  it('every ambient layer but none and dust has its own motif', () => {
    for (const layer of SCENE_AMBIENT_IDS) {
      if (layer === 'none' || layer === 'dust') continue
      expect(readOrbRing(theme(layer), null).motif, layer).not.toBe('dot')
    }
    expect(CURSOR_IDS).toContain('trail-hearts')
  })

  it('every built-in theme reads fully, and no two of them make the same ring', () => {
    expect(builtIns).toHaveLength(28)
    const rings = builtIns.map((t) => {
      const ring = readOrbRing(t, null)
      expect(Object.keys(ring.light ?? {}), t.id).toHaveLength(4)
      expect(Object.keys(ring.dark ?? {}), t.id).toHaveLength(4)
      return JSON.stringify(ring)
    })
    expect(new Set(rings).size).toBe(28)
  })

  it('reads a locked theme (definition only)', () => {
    expect(readOrbRing(theme('snow'), null).motif).toBe('snow')
  })

  it('without a theme the accent colours the ring', () => {
    const ring = readOrbRing(null, '#e0455a')
    expect(ring.motif).toBe('dot')
    expect(ring.dark).toEqual(ring.light)
    expect(ring.light?.a).toBe('#e0455a')
    expect(ring.light?.motif).toBe('#e0455a')
  })

  it('without a theme or an accent it sets no colours (the site tokens apply)', () => {
    for (const bad of [undefined, null, 7, 'x', [], {}, { definition: 3 }, { definition: { palette: 'no' } }]) {
      const ring = readOrbRing(bad, null)
      expect(ring).toEqual({ motif: 'dot', companion: null, light: null, dark: null })
    }
  })

  it('never passes anything but a plain colour into CSS', () => {
    const hostile = {
      definition: {
        palette: { light: { accent: 'url(x)', accent2: '#222222', glow: 'red;}' }, dark: null },
        ambient: { layer: 'petals', color: { light: 'var(--x)' } },
      },
    }
    const ring = readOrbRing(hostile, 'expression(1)')
    expect(ring.light).toEqual({ b: '#222222' })
    expect(ring.dark).toBeNull()
    expect(readOrbRing(hostile, '#abcdef').light).toMatchObject({ a: '#abcdef', b: '#222222', glow: '#abcdef' })
  })

  it('accepts exactly the colours the theme schema accepts', () => {
    expect(ORB_COLOUR.source).toBe(COLOR.source)
  })
})

describe('ringStyle', () => {
  it('writes the custom properties of the asked mode', () => {
    expect(ringStyle(readOrbRing(theme('petals'), null), 'dark')).toEqual({
      '--ring-a': '#aaaaaa',
      '--ring-b': '#bbbbbb',
      '--ring-motif': '#cccccc',
      '--ring-glow': '#cccccc',
    })
  })

  it('writes nothing when there are no colours', () => {
    expect(ringStyle(readOrbRing(null, null), 'light')).toEqual({})
    expect(ringStyle(undefined, 'light')).toEqual({})
  })
})

describe('ring stylesheet', () => {
  const css = compile(fileURLToPath(new URL('./OrbRing.module.scss', import.meta.url))).css

  it('moves only by transform, and not at all for reduced motion or a locked world', () => {
    const frames = [...css.matchAll(/@keyframes[^{]+\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map((m) => m[1]!)
    expect(frames.length).toBeGreaterThan(0)
    for (const body of frames) {
      for (const decl of body.matchAll(/([a-z-]+):/g)) expect(['transform', 'opacity']).toContain(decl[1])
    }
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*animation: none/)
    expect(css).toMatch(/\[data-muted\][^{]*\{[^}]*animation: none/)
  })
})
