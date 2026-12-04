import { describe, expect, it } from 'vitest'
import { ALPHA_STEPS, alphaStep } from './pathPen'

describe('alphaStep', () => {
  it('rounds up to one of eight levels, so a fade moves smoothly and a faint mark never vanishes', () => {
    expect(ALPHA_STEPS).toBe(8)
    expect(alphaStep(0.01)).toBe(0.125)
    expect(alphaStep(0.125)).toBe(0.125)
    expect(alphaStep(0.26)).toBe(0.375)
    expect(alphaStep(0.5)).toBe(0.5)
    expect(alphaStep(0.99)).toBe(1)
  })

  it('clamps above 1, and leaves nothing for nothing', () => {
    expect(alphaStep(1)).toBe(1)
    expect(alphaStep(1.7)).toBe(1)
    expect(alphaStep(0)).toBe(0)
  })
})
