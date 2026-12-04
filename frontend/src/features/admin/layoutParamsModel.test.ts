import { describe, expect, it } from 'vitest'
import { SCENE_LAYOUTS } from '../scenes/layouts/registry'
import { paramControls } from './layoutParamsModel'

const controls = (id: 'ken-burns' | 'masonry' | 'film-strip') => paramControls(SCENE_LAYOUTS[id]!.paramsSchema)
const byKey = (id: Parameters<typeof controls>[0], key: string) => controls(id).find((c) => c.key === key)

describe('paramControls: the layout params schema as form controls', () => {
  it('reads the shared typed keys with their bounds and choices', () => {
    expect(byKey('masonry', 'columns')).toEqual({ key: 'columns', kind: 'number', min: 1, max: 12, step: 1 })
    expect(byKey('masonry', 'gap')).toEqual({ key: 'gap', kind: 'number', min: 0, max: 200, step: 1 })
    expect(byKey('masonry', 'shadow')).toEqual({ key: 'shadow', kind: 'choice', options: ['none', 'soft', 'glow'] })
    expect(byKey('masonry', 'autoplay')).toEqual({ key: 'autoplay', kind: 'flag' })
    expect(byKey('masonry', 'aspectRatio')).toEqual({ key: 'aspectRatio', kind: 'text' })
  })

  it("adds the layout's own keys, with fractional steps for small ranges", () => {
    expect(byKey('ken-burns', 'zoom')).toEqual({ key: 'zoom', kind: 'number', min: 1, max: 1.5, step: 0.01 })
    expect(byKey('film-strip', 'sprockets')).toEqual({ key: 'sprockets', kind: 'flag' })
    expect(byKey('masonry', 'zoom')).toBeUndefined()
  })

  it('lists each key once, the shared ones first', () => {
    const keys = controls('ken-burns').map((c) => c.key)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys.slice(0, 3)).toEqual(['columns', 'gap', 'aspectRatio'])
    expect(keys.at(-1)).toBe('zoom')
  })
})
