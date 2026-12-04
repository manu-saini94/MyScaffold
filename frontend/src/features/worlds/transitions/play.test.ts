import { afterEach, describe, expect, it, vi } from 'vitest'
import { lightEffects } from './play'

afterEach(() => vi.unstubAllGlobals())

describe('lightEffects', () => {
  it('works without navigator or window (server rendering, workers): full effects', () => {
    vi.stubGlobal('navigator', undefined)
    vi.stubGlobal('window', undefined)
    expect(lightEffects()).toBe(false)
  })

  it('a device with few cores or the data saver gets the light path', () => {
    vi.stubGlobal('navigator', { hardwareConcurrency: 4 })
    expect(lightEffects()).toBe(true)
    vi.stubGlobal('navigator', { hardwareConcurrency: 8, connection: { saveData: true } })
    expect(lightEffects()).toBe(true)
  })

  it('a coarse pointer gets the light path; a roomy desktop does not', () => {
    vi.stubGlobal('navigator', { hardwareConcurrency: 8 })
    vi.stubGlobal('window', { matchMedia: (q: string) => ({ matches: q === '(pointer: coarse)' }) })
    expect(lightEffects()).toBe(true)
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
    expect(lightEffects()).toBe(false)
  })
})
