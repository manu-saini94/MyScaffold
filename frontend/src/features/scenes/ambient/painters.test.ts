// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { PARTICLE_PRESETS } from './presets'
import { fakeContext, stubCanvas } from './test-canvas'
import { tuneFrom, type AmbientParams } from './types'

const COLOURS = { accent: '#ffeedd', accent2: 'rgb(10, 20, 30)', glow: '#abc' }
const PARAMS: AmbientParams[] = [
  {},
  { wind: 0.4, gusts: true },
  { wind: -0.3 },
  { glowPulse: true, skyBlend: 0.2 },
  { flicker: 0.5, scratches: true },
  { depthLayers: 3 },
  { origami: true },
  { condensation: 0.5 },
]

afterEach(() => {
  document.body.innerHTML = ''
})

describe('particle presets', () => {
  it.each(Object.entries(PARTICLE_PRESETS))('%s draws frames for every param mix without throwing', (_id, preset) => {
    stubCanvas() // sprites pre-render on their own canvases
    for (const params of PARAMS) {
      const { ctx, calls } = fakeContext()
      const painter = preset.factory(1280, 720, 40, COLOURS, tuneFrom(params))
      for (let i = 0; i < 90; i++) painter.frame(ctx, 1 / 60, i / 60)
      painter.frame(ctx, 0.05, 1000) // a long gap: particles leave and respawn
      const drew = (calls.fill ?? 0) + (calls.stroke ?? 0) + (calls.drawImage ?? 0)
      expect(drew).toBeGreaterThan(0)
    }
  })

  it('a zero count draws nothing heavy', () => {
    stubCanvas()
    const { ctx, calls } = fakeContext()
    PARTICLE_PRESETS.bokeh.factory(800, 600, 0, COLOURS, tuneFrom({})).frame(ctx, 0.016, 1)
    expect(calls.drawImage ?? 0).toBe(0)
  })
})
