import { describe, expect, it } from 'vitest'
import { LAYOUT_GROUPS, layoutHint, layoutLabel } from './catalog'
import { LAYOUT_KINDS } from './schema'

describe('layout catalog (the admin pickers)', () => {
  it('puts every one of the 25 layouts in exactly one group', () => {
    const grouped = LAYOUT_GROUPS.flatMap((g) => g.kinds)
    expect([...grouped].sort()).toEqual([...LAYOUT_KINDS].sort())
    expect(new Set(grouped).size).toBe(grouped.length)
  })

  it('names the groups by kind, in a fixed order', () => {
    expect(LAYOUT_GROUPS.map((g) => g.label)).toEqual(['Grids & walls', 'Film & slideshow', 'Story', 'Playful', 'Maps & orbits'])
    expect(LAYOUT_GROUPS.every((g) => g.kinds.length > 0)).toBe(true)
  })

  it('gives each layout a readable label and a one-line hint', () => {
    for (const kind of LAYOUT_KINDS) {
      expect(layoutLabel(kind), kind).toMatch(/^[A-Z][a-z]/)
      expect(layoutLabel(kind), kind).not.toContain('-')
      expect(layoutHint(kind).length, kind).toBeGreaterThan(10)
      expect(layoutHint(kind).length, kind).toBeLessThanOrEqual(60)
    }
    expect(layoutLabel('filmstrip-reel')).toBe('Filmstrip reel')
    expect(layoutLabel('netflix-rows')).toBe('Netflix rows')
    expect(layoutLabel('ken-burns')).toBe('Ken Burns')
  })
})
