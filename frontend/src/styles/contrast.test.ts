// Contrast per token set (site, midnight, every world wallpaper) lives in themes/contrast.test.ts.
import { describe, expect, it } from 'vitest'
import { contrastRatio, luminance, passesAA } from './contrast'

describe('contrast helpers', () => {
  it('matches the WCAG reference points', () => {
    expect(luminance('#000')).toBe(0)
    expect(luminance('#ffffff')).toBeCloseTo(1, 6)
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 6)
    expect(contrastRatio('#fff', '#fff')).toBe(1)
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })

  it('is symmetric and applies the large-text threshold', () => {
    expect(contrastRatio('#6b4e0e', '#ffffff')).toBe(contrastRatio('#ffffff', '#6b4e0e'))
    expect(passesAA('#777777', '#ffffff')).toBe(false)
    expect(passesAA('#777777', '#ffffff', true)).toBe(true)
  })

  it('rejects anything that is not a hex colour', () => {
    expect(() => luminance('red')).toThrow(/Not a hex colour/)
    expect(() => luminance('#12345')).toThrow()
  })
})
