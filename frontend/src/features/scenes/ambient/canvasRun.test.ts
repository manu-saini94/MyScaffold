// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Painter } from '../../worlds/ambient/draw'
import { runCanvas, type CanvasRun } from './canvasRun'
import { setHidden, sizedCanvas, stubCanvas, stubIntersection } from './test-canvas'
import { tuneFrom, type ScenePainterFactory } from './types'

let raf: ReturnType<typeof vi.fn>
let cancel: ReturnType<typeof vi.fn>
let frames: number
let counts: number[]

const factory: ScenePainterFactory = (_w, _h, count): Painter => {
  counts.push(count)
  return { frame: () => void frames++ }
}

const run = (over: Partial<CanvasRun> = {}): CanvasRun => ({
  factory,
  colours: { accent: '#fff', accent2: '#000', glow: '#f0f' },
  tune: tuneFrom({}),
  density: 0.5,
  speed: 1,
  motion: 'medium',
  sizing: { perPx: 10000, min: 10, max: 400 },
  still: false,
  ...over,
})

function setDevice(coarse: boolean, cores: number) {
  window.matchMedia = vi.fn((query: string) => ({ matches: coarse && query.includes('coarse'), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as never
  Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: cores })
}

beforeEach(() => {
  frames = 0
  counts = []
  stubCanvas()
  raf = vi.fn(() => 1)
  cancel = vi.fn()
  vi.stubGlobal('requestAnimationFrame', raf)
  vi.stubGlobal('cancelAnimationFrame', cancel)
  setDevice(false, 8)
  setHidden(false)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('runCanvas', () => {
  it('under reduced motion paints one static frame and never starts a loop', () => {
    stubIntersection()
    const stop = runCanvas(sizedCanvas(1440, 900), run({ still: true }))
    expect(frames).toBe(1)
    expect(raf).not.toHaveBeenCalled()
    stop()
  })

  it('runs one rAF loop while visible, and pauses when the tab is hidden', () => {
    stubIntersection()
    const stop = runCanvas(sizedCanvas(1440, 900), run())
    expect(raf).toHaveBeenCalledTimes(1)

    setHidden(true)
    expect(cancel).toHaveBeenCalled()
    expect(raf).toHaveBeenCalledTimes(1) // nothing new requested while hidden

    setHidden(false)
    expect(raf).toHaveBeenCalledTimes(2)
    stop()
  })

  it('pauses while the canvas is off screen (IntersectionObserver)', () => {
    const io = stubIntersection()
    const stop = runCanvas(sizedCanvas(1440, 900), run())
    expect(raf).toHaveBeenCalledTimes(1)
    const cancelled = cancel.mock.calls.length

    io.fire(false)
    expect(cancel.mock.calls.length).toBeGreaterThan(cancelled)
    expect(raf).toHaveBeenCalledTimes(1)

    io.fire(true)
    expect(raf).toHaveBeenCalledTimes(2)
    stop()
  })

  it('scales the particle count with the theme density and the device', () => {
    stubIntersection()
    runCanvas(sizedCanvas(1440, 900), run({ density: 0.5 }))()
    runCanvas(sizedCanvas(1440, 900), run({ density: 1 }))()
    runCanvas(sizedCanvas(1440, 900), run({ density: 0 }))()
    runCanvas(sizedCanvas(390, 844), run({ density: 0.5 }))()
    setDevice(true, 4)
    runCanvas(sizedCanvas(1440, 900), run({ density: 0.5 }))()
    runCanvas(sizedCanvas(1440, 900), run({ density: 0.5, motion: 'low' }))()

    const [designed, dense, sparse, phone, coarseFewCores, low] = counts
    expect(designed).toBe(130) // 1440 * 900 / 10000
    expect(dense).toBeGreaterThan(designed!)
    expect(sparse).toBeLessThan(designed!)
    expect(phone).toBeLessThan(designed! * 0.6)
    expect(coarseFewCores).toBeLessThan(designed!)
    expect(low).toBeLessThan(coarseFewCores!)
  })

  it('a frame cap paints only once the cap interval has passed, with the whole time as its dt', () => {
    stubIntersection()
    const dts: number[] = []
    const capped: ScenePainterFactory = () => ({ frame: (_ctx, dt) => void dts.push(dt) })
    const stop = runCanvas(sizedCanvas(800, 600), run({ factory: capped, fps: 30 }))
    const loop = raf.mock.calls[0]![0] as FrameRequestCallback
    const start = performance.now()
    dts.length = 0
    for (const at of [16.7, 33.4, 50.1, 66.8]) loop(start + at)
    expect(dts).toHaveLength(2) // 33.4 and 66.8: every other 60 Hz frame
    expect(dts[0]).toBeCloseTo(0.0334, 3)
    stop()
  })

  it('a pixel-ratio cap keeps the canvas at that ratio', () => {
    stubIntersection()
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 2 })
    try {
      const canvas = sizedCanvas(800, 600)
      runCanvas(canvas, run({ dprCap: 1 }))()
      expect(canvas.width).toBe(800)
      const free = sizedCanvas(800, 600)
      runCanvas(free, run())()
      expect(free.width).toBe(1400) // the budget's own cap on a roomy desktop, 1.75
    } finally {
      Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 1 })
    }
  })

  it('a hold stops the loop without re-seeding, and lets it run again when released', () => {
    stubIntersection()
    let held = false
    const listeners = new Set<() => void>()
    const hold = { held: () => held, subscribe: (cb: () => void) => (listeners.add(cb), () => void listeners.delete(cb)) }
    const stop = runCanvas(sizedCanvas(800, 600), run({ hold }))
    expect(raf).toHaveBeenCalledTimes(1)
    held = true
    listeners.forEach((cb) => cb())
    expect(cancel).toHaveBeenCalled()
    expect(raf).toHaveBeenCalledTimes(1)
    held = false
    listeners.forEach((cb) => cb())
    expect(raf).toHaveBeenCalledTimes(2)
    expect(counts).toHaveLength(1) // seeded once
    stop()
    expect(listeners.size).toBe(0)
  })

  it('a stop removes the loop and the listeners', () => {
    stubIntersection()
    const stop = runCanvas(sizedCanvas(800, 600), run())
    stop()
    setHidden(true)
    setHidden(false)
    expect(raf).toHaveBeenCalledTimes(1)
  })
})
