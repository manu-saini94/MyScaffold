import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SCENE_AMBIENT_IDS } from '../theme/schema'
import { densityScale, deviceFactor, maxDpr, particleCount, shapeCount } from './budget'
import { PARTICLE_PRESETS } from './presets'
import { SCENE_AMBIENTS } from './registry'

// Pinned to the Java enum by SceneVocabularyParityTest, so this is parity with the server's ambient list.
const FILE = new URL('../../../../../backend/src/test/resources/scene-vocabulary.json', import.meta.url)
const vocabulary = JSON.parse(readFileSync(FILE, 'utf8')) as { ambientLayers: string[] }

describe('ambient registry', () => {
  it('has a layer for every ambient id in the scene vocabulary, and nothing else', () => {
    const drawn = vocabulary.ambientLayers.filter((id) => id !== 'none').sort()
    expect(Object.keys(SCENE_AMBIENTS).sort()).toEqual(drawn)
    expect([...SCENE_AMBIENT_IDS]).toEqual(vocabulary.ambientLayers)
  })

  it('every particle layer names a real preset', () => {
    for (const entry of Object.values(SCENE_AMBIENTS)) {
      if (entry.kind === 'particles') expect(PARTICLE_PRESETS[entry.preset]).toBeDefined()
    }
  })

  it('the seven bespoke layers of the plan are their own lazy components', () => {
    const bespoke = Object.entries(SCENE_AMBIENTS)
      .filter(([, e]) => e.kind === 'bespoke')
      .map(([id]) => id)
      .sort()
    expect(bespoke).toEqual(['aurora', 'clouds', 'glass-rain', 'isles', 'nebula', 'rune-ring', 'waves'])
  })
})

describe('budget', () => {
  it('density 0.5 is the designed count; 0 a quarter, 1 seven quarters', () => {
    expect(densityScale(0.5)).toBe(1)
    expect(densityScale(0)).toBe(0.25)
    expect(densityScale(1)).toBe(1.75)
    expect(densityScale(5)).toBe(1.75)
  })

  it('small screens, coarse pointers, few cores and motion low each lower the factor', () => {
    const desktop = { width: 1440, coarse: false, cores: 8 }
    expect(deviceFactor(desktop, 'high')).toBe(1)
    expect(deviceFactor({ ...desktop, width: 390 }, 'high')).toBeCloseTo(0.6)
    expect(deviceFactor({ ...desktop, coarse: true }, 'high')).toBeCloseTo(0.8)
    expect(deviceFactor({ ...desktop, cores: 4 }, 'high')).toBeCloseTo(0.7)
    expect(deviceFactor(desktop, 'low')).toBeCloseTo(0.6)
    expect(deviceFactor({ width: 390, coarse: true, cores: 4 }, 'low')).toBeCloseTo(0.6 * 0.8 * 0.7 * 0.6)
  })

  it('counts stay within the device-scaled bounds', () => {
    const base = { w: 1000, h: 1000, perPx: 1000, min: 10, max: 100 }
    expect(particleCount({ ...base, density: 0.5, factor: 1 })).toBe(100)
    expect(particleCount({ ...base, density: 0.5, factor: 0.5 })).toBe(50)
    expect(particleCount({ ...base, w: 10, h: 10, density: 0, factor: 0.5 })).toBe(5)
    expect(shapeCount(3, 5, 0.5, 1)).toBe(3)
    expect(shapeCount(3, 5, 1, 1)).toBe(5)
    expect(shapeCount(3, 5, 0, 0.3)).toBe(1)
    expect(maxDpr(1)).toBe(1.75)
    expect(maxDpr(0.6)).toBe(1.25)
  })
})
