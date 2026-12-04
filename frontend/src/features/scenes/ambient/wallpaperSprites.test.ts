// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { PARTICLE_PRESETS, type ParticlePresetId } from './presets'
import { fakeContext, stubCanvas } from './test-canvas'
import { tuneFrom } from './types'

const KINDS: ParticlePresetId[] = ['curledPetals', 'sakura', 'florets', 'marigold', 'jasmine', 'maple', 'bubbles', 'motes', 'lotus', 'skyLanterns']
const COLOURS = { accent: '#ffeedd', accent2: '#aa3344', glow: '#ffffff' }

/** A context that, like a real canvas, refuses a negative radius. */
function strictContext() {
  const fake = fakeContext()
  const ctx = fake.ctx as unknown as Record<string, unknown>
  ctx.arc = (_x: number, _y: number, r: number) => {
    if (r < 0) throw new RangeError(`negative arc radius ${r}`)
  }
  ctx.ellipse = (_x: number, _y: number, rx: number, ry: number) => {
    if (rx < 0 || ry < 0) throw new RangeError(`negative ellipse radius ${rx}, ${ry}`)
  }
  return fake.ctx
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('wallpaper particle kinds', () => {
  it.each(KINDS)('%s is a preset of the shared engine', (kind) => {
    expect(PARTICLE_PRESETS[kind]).toBeDefined()
  })

  // A software canvas pays for every call: each kind traces all its particles into a few shared paths (one per colour
  // and opacity step) and fills each once, so the calls per frame do not grow with the particle count.
  it.each(KINDS)('%s draws with a fixed handful of calls, however many particles', (kind) => {
    stubCanvas()
    const calls = (count: number) => {
      const fake = fakeContext()
      const painter = PARTICLE_PRESETS[kind].factory(1280, 720, count, COLOURS, tuneFrom({ wind: 0.2 }))
      for (let i = 0; i < 5; i++) painter.frame(fake.ctx, 1 / 30, i / 30)
      const c = fake.calls
      return ((c.fill ?? 0) + (c.stroke ?? 0) + (c.drawImage ?? 0) + (c.save ?? 0) + (c.setTransform ?? 0)) / 5
    }
    // at most layers x colours x ALPHA_STEPS groups, one fill or stroke each: never more with more particles
    const few = calls(30)
    const many = calls(2000)
    expect(few, `${kind}: ${few} calls for 30`).toBeLessThanOrEqual(40)
    expect(many, `${kind}: ${many} calls for 2000`).toBeLessThanOrEqual(40)
  })

  it.each(KINDS)('%s survives the engine handing it a slightly negative first dt', (kind) => {
    stubCanvas()
    const painter = PARTICLE_PRESETS[kind].factory(1280, 720, 40, COLOURS, tuneFrom({ wind: 0.2 }))
    const ctx = strictContext()
    expect(() => {
      painter.frame(ctx, -0.004, 0)
      for (let i = 1; i < 400; i++) painter.frame(ctx, i % 50 === 0 ? -0.002 : 1 / 30, i / 30)
    }).not.toThrow()
  })
})
