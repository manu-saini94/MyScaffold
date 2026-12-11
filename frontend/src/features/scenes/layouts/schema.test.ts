import { describe, expect, it } from 'vitest'
import { LAYOUT_KINDS, layoutDefinitionSchema, sceneLayoutSchema } from './schema'

const ok = (value: unknown) => layoutDefinitionSchema.safeParse(value).success

describe('layout schema', () => {
  it('lists the 31 presets once each', () => {
    expect(LAYOUT_KINDS).toHaveLength(31)
    expect(new Set(LAYOUT_KINDS).size).toBe(31)
    expect(LAYOUT_KINDS.slice(-6)).toEqual(['hero-spotlight', 'justified-rows', 'mosaic-quilt', 'flower-bloom', 'wave-ribbon', 'diary-pages'])
  })

  it('accepts a preset with an optional mobile fallback and params', () => {
    expect(ok({ layout: 'coverflow', mobileFallback: 'netflix-rows', params: { angle: 45 } })).toBe(true)
    expect(ok({ layout: 'masonry', mobileFallback: null, params: null })).toBe(true)
    expect(ok({ layout: 'masonry' })).toBe(true)
  })

  it("checks the owner's typed params and leaves other keys to the bounded-map rules", () => {
    expect(
      ok({
        layout: 'masonry',
        params: {
          columns: 3, gap: 16.5, aspectRatio: '4/5', cardRadius: 12, shadow: 'glow', captionPosition: 'side',
          captionStyle: 'typewriter', autoplay: true, intervalMs: 5000, entranceAnimation: 'stagger',
          hoverEffect: 'tilt', anyOther: 'fine',
        },
      }),
    ).toBe(true)
    for (const params of [
      { columns: 0 }, { columns: 2.5 }, { columns: '3' }, { gap: -1 }, { aspectRatio: '4:5' }, { aspectRatio: '0/5' },
      { cardRadius: 101 }, { shadow: 'hard' }, { captionPosition: 'top' }, { captionStyle: 'bounce' },
      { autoplay: 'yes' }, { intervalMs: 100 }, { entranceAnimation: 'spin' }, { hoverEffect: 'glow' },
      { other: { nested: 1 } }, { other: 'a; b' }, { 'Bad-Key': 1 },
    ]) {
      expect(ok({ layout: 'masonry', params }), JSON.stringify(params)).toBe(false)
    }
  })

  it('refuses unknown presets, the old kind field and unknown fields', () => {
    expect(ok({ layout: 'three-d-globe' })).toBe(false)
    expect(ok({ kind: 'masonry' })).toBe(false)
    expect(ok({ layout: 'masonry', css: 'x' })).toBe(false)
  })

  it('wraps a definition with a kebab-case id and a name', () => {
    expect(sceneLayoutSchema.safeParse({ id: 'my-bento', name: 'Mine', definition: { layout: 'bento' } }).success).toBe(true)
    expect(sceneLayoutSchema.safeParse({ id: 'My Bento', name: 'Mine', definition: { layout: 'bento' } }).success).toBe(false)
    expect(sceneLayoutSchema.safeParse({ id: 'my-bento', name: '  ', definition: { layout: 'bento' } }).success).toBe(false)
  })
})
