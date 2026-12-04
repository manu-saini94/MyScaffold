import { describe, expect, it } from 'vitest'
import { navigationOrigin } from './navOrigin'

const rect = { left: 10, top: 20, width: 100, height: 40 }

describe('navigationOrigin', () => {
  it('takes the clicked card from a PUSH navigation', () => {
    expect(navigationOrigin('PUSH', { origin: rect })).toEqual(rect)
    expect(navigationOrigin('REPLACE', { origin: rect })).toEqual(rect)
  })

  it('ignores it on back and forward (POP)', () => {
    expect(navigationOrigin('POP', { origin: rect })).toBeUndefined()
  })

  it('ignores anything that is not a finite rect', () => {
    expect(navigationOrigin('PUSH', null)).toBeUndefined()
    expect(navigationOrigin('PUSH', { origin: 'here' })).toBeUndefined()
    expect(navigationOrigin('PUSH', { origin: { ...rect, left: Number.NaN } })).toBeUndefined()
    expect(navigationOrigin('PUSH', { origin: { ...rect, top: '20' } })).toBeUndefined()
  })
})
