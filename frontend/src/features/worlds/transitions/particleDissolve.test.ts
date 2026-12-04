// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  flightOf,
  heroImage,
  makeParticles,
  particleDissolve,
  particleGrid,
  PARTICLES_LIGHT,
  PARTICLES_MAX,
  seeded,
  sourceBox,
} from './particleDissolve'
import { installFakeWaapi, type FakeWaapi } from './test-waapi'
import type { TransitionContext } from './types'

const STAGE = { left: 0, top: 0, width: 1440, height: 900 }

/** jsdom lays nothing out: give an element a box. */
function boxed<E extends Element>(el: E, box: { left: number; top: number; width: number; height: number }): E {
  el.getBoundingClientRect = () => ({ ...box, right: box.left + box.width, bottom: box.top + box.height, x: box.left, y: box.top, toJSON: () => box }) as DOMRect
  return el
}

/** A decoded photo of `natural` size laid out at `box`. */
function photo(box: typeof STAGE, natural = { width: 1400, height: 1000 }, decoded = true): HTMLImageElement {
  const img = document.createElement('img')
  Object.defineProperty(img, 'complete', { value: decoded })
  Object.defineProperty(img, 'naturalWidth', { value: decoded ? natural.width : 0 })
  Object.defineProperty(img, 'naturalHeight', { value: decoded ? natural.height : 0 })
  return boxed(img, box)
}

interface Canvas2d {
  canvas: HTMLCanvasElement
  /** Its size when the effect made it (the effect empties its canvases once it is done). */
  size: [number, number]
  calls: Record<string, number>
}

/** Every canvas gets a recording 2D context whose pixels are opaque. */
function stubCanvas(): Canvas2d[] {
  const made: Canvas2d[] = []
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    const calls: Record<string, number> = {}
    made.push({ canvas: this, size: [this.width, this.height], calls })
    const count = (name: string) => () => {
      calls[name] = (calls[name] ?? 0) + 1
    }
    return {
      canvas: this,
      drawImage: count('drawImage'),
      clearRect: count('clearRect'),
      setTransform: count('setTransform'),
      beginPath: count('beginPath'),
      rect: count('rect'),
      fill: count('fill'),
      getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4).fill(200) }),
    } as never
  })
  return made
}

function context(over: Partial<TransitionContext> = {}): TransitionContext {
  const container = boxed(document.createElement('div'), STAGE)
  const from = document.createElement('div')
  const to = document.createElement('div')
  container.append(from, to)
  document.body.appendChild(container)
  return { from, to, container, fromTheme: null, toTheme: null, reducedMotion: false, durationMs: 1800, easing: 'linear', ...over }
}

const device = (light: boolean) => {
  vi.stubGlobal('navigator', { ...navigator, hardwareConcurrency: light ? 4 : 8, connection: { saveData: false } })
  window.matchMedia = ((query: string) => ({ matches: false, media: query })) as unknown as typeof window.matchMedia
}

let waapi: FakeWaapi

beforeEach(() => {
  waapi = installFakeWaapi('auto')
  device(false)
})

afterEach(() => {
  vi.useRealTimers()
  waapi.restore()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('particleGrid', () => {
  it.each([PARTICLES_MAX, PARTICLES_LIGHT])('never makes more than %i particles, whatever the shape of the photo', (max) => {
    for (const [w, h] of [[1440, 900], [390, 844], [900, 900], [1, 10000], [10000, 1], [37, 2], [3000, 2000]]) {
      const { cols, rows } = particleGrid(w!, h!, max)
      expect(cols * rows, `${w}x${h}`).toBeLessThanOrEqual(max)
      expect(cols * rows, `${w}x${h}`).toBeGreaterThan(0)
    }
  })

  it('fills most of the budget on an ordinary photo, with square cells', () => {
    const { cols, rows } = particleGrid(1200, 800, PARTICLES_MAX)
    expect(cols * rows).toBeGreaterThan(PARTICLES_MAX * 0.9)
    expect(Math.abs(1200 / cols - 800 / rows)).toBeLessThan(1)
  })

  it('is empty for an empty area', () => {
    expect(particleGrid(0, 500, PARTICLES_MAX)).toEqual({ cols: 0, rows: 0 })
  })

  it('the light budget is well under the full one, within the plan’s 2–3k at most', () => {
    expect(PARTICLES_MAX).toBeLessThanOrEqual(3000)
    expect(PARTICLES_MAX).toBeGreaterThanOrEqual(2000)
    expect(PARTICLES_LIGHT).toBeLessThan(PARTICLES_MAX / 2)
  })
})

describe('heroImage', () => {
  it('picks the decoded photo showing the most of itself on the stage', () => {
    const layer = document.createElement('div')
    const small = photo({ left: 0, top: 0, width: 200, height: 200 })
    const big = photo({ left: 300, top: 100, width: 800, height: 600 })
    const halfOff = photo({ left: 1100, top: 0, width: 1000, height: 900 }) // 340 of 1000 px on the stage
    const notDecoded = photo({ left: 0, top: 0, width: 1440, height: 900 }, undefined, false)
    const offStage = photo({ left: 0, top: 1000, width: 1440, height: 900 })
    layer.append(small, big, halfOff, notDecoded, offStage)
    const hero = heroImage(layer, STAGE)!
    expect(hero.img).toBe(big)
    expect(hero.visible).toEqual({ left: 300, top: 100, width: 800, height: 600 })
  })

  it('is null without a photo on the stage', () => {
    const layer = document.createElement('div')
    layer.append(photo({ left: 0, top: 2000, width: 400, height: 400 }))
    expect(heroImage(layer, STAGE)).toBeNull()
  })
})

describe('sourceBox', () => {
  it('maps the visible part of a cover-cropped photo onto its own pixels', () => {
    // a 2000x1000 photo covering a 500x500 box shows its centre 1000x1000; the visible right half is x 1000..1500
    const box = sourceBox({ width: 2000, height: 1000 }, { left: 0, top: 0, width: 500, height: 500 }, { left: 250, top: 0, width: 250, height: 500 }, 'cover')
    expect(box).toEqual({ left: 1000, top: 0, width: 500, height: 1000 })
  })

  it('takes the whole photo for a stretched fit', () => {
    expect(sourceBox({ width: 800, height: 600 }, { left: 10, top: 10, width: 400, height: 300 }, { left: 10, top: 10, width: 400, height: 300 }, 'fill')).toEqual({ left: 0, top: 0, width: 800, height: 600 })
  })
})

describe('makeParticles', () => {
  const opaque = (cols: number, rows: number) => new Uint8ClampedArray(cols * rows * 4).fill(255)

  it('releases the pieces nearest the centre first and spreads every release over the run', () => {
    const p = makeParticles(opaque(20, 10), 20, 10, { left: 0, top: 0, width: 200, height: 100 }, { x: 0, y: 0 }, seeded(1))
    expect(p.count).toBe(200)
    const corner = p.release[0]! // the cell at the centre point
    const far = p.release[p.count - 1]! // the opposite corner
    expect(far - corner).toBeGreaterThan(0.25)
    for (const r of p.release) {
      expect(r).toBeGreaterThanOrEqual(0)
      expect(r + 0.45).toBeLessThanOrEqual(1) // every piece is gone before the run ends
    }
  })

  it('makes no particle for a transparent pixel and one fill colour per colour', () => {
    const data = opaque(4, 1)
    data[3] = 0 // the first pixel is transparent
    data.set([10, 20, 30, 255], 8) // the third pixel is another colour
    const p = makeParticles(data, 4, 1, { left: 0, top: 0, width: 40, height: 10 }, { x: 20, y: 5 }, seeded(2))
    expect(p.count).toBe(3)
    expect(p.colours).toEqual(['rgb(248 248 248)', 'rgb(8 16 24)'])
    expect(p.buckets.map((b) => b.length)).toEqual([2, 1])
  })

  it('a piece flies from its release until it is gone', () => {
    expect(flightOf(0.2, 0.1)).toBe(0)
    expect(flightOf(0.2, 0.2)).toBe(0)
    expect(flightOf(0.2, 0.425)).toBeCloseTo(0.5)
    expect(flightOf(0.2, 0.9)).toBe(1)
  })
})

describe('particle-dissolve', () => {
  it('lays the hero photo on a canvas, hides the photo itself and fades the next scene in, on the effect clock', async () => {
    const canvases = stubCanvas()
    const ctx = context()
    const hero = photo({ left: 200, top: 100, width: 1000, height: 700 })
    ctx.from.appendChild(hero)
    await particleDissolve(ctx)

    const fx = waapi.animations.find((a) => a.el instanceof HTMLCanvasElement)!
    expect(fx.keyframes.at(-1)).toEqual({ opacity: 0 })
    expect(waapi.animations.find((a) => a.el === hero)!.keyframes).toEqual([{ opacity: 0 }, { opacity: 0 }])
    expect(waapi.animations.find((a) => a.el === ctx.to)).toBeDefined()
    expect(waapi.animations.every((a) => a.options.easing === 'linear')).toBe(true)
    // the sample canvas is the particle grid itself
    const [cols, rows] = canvases[0]!.size
    expect(cols * rows).toBeLessThanOrEqual(PARTICLES_MAX)
    expect(cols * rows).toBeGreaterThan(PARTICLES_LIGHT)
    // the canvas went with the transition, and every canvas it made gave its memory back (iOS frees it only then)
    expect(ctx.container.querySelector('canvas')).toBeNull()
    expect(canvases.map((c) => [c.canvas.width, c.canvas.height])).toEqual(canvases.map(() => [0, 0]))
  })

  it('samples at most the light budget on a light device, at pixel ratio 1', async () => {
    device(true)
    vi.stubGlobal('devicePixelRatio', 3)
    const canvases = stubCanvas()
    const ctx = context()
    ctx.from.appendChild(photo({ left: 0, top: 0, width: 1440, height: 900 }))
    await particleDissolve(ctx)
    const [sample, backing] = canvases.map((c) => c.size)
    expect(sample![0] * sample![1]).toBeLessThanOrEqual(PARTICLES_LIGHT)
    expect(backing).toEqual([1440, 900])
  })

  it('caps the pixel ratio at 1.5 on a capable device', async () => {
    vi.stubGlobal('devicePixelRatio', 3)
    const canvases = stubCanvas()
    const ctx = context()
    ctx.from.appendChild(photo({ left: 0, top: 0, width: 1440, height: 900 }))
    await particleDissolve(ctx)
    expect(canvases[1]!.size).toEqual([2160, 1350])
  })

  it('draws the pieces each frame on the effect clock until they are gone', async () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    waapi.restore()
    waapi = installFakeWaapi('manual')
    const canvases = stubCanvas()
    const ctx = context()
    ctx.from.appendChild(photo({ left: 0, top: 0, width: 1440, height: 900 }))
    const running = particleDissolve(ctx)
    const driver = waapi.animations.find((a) => a.el instanceof HTMLCanvasElement)!
    const paint = canvases[2]!
    const before = paint.calls.rect ?? 0
    driver.progress = 0.5
    await vi.advanceTimersByTimeAsync(20)
    expect(paint.calls.rect ?? 0).toBeGreaterThan(before)
    // the copy loses each released cell once
    expect(canvases[1]!.calls.clearRect).toBeGreaterThan(0)
    waapi.finishAll()
    await running
  })

  it('without a photo on the stage it is the crossfade', async () => {
    stubCanvas()
    const ctx = context()
    await particleDissolve(ctx)
    expect(waapi.animations).toHaveLength(1)
    expect(waapi.animations[0]!.el).toBe(ctx.to)
    expect(waapi.animations[0]!.keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }])
  })

  it('a photo the canvas may not read is the crossfade', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
      return {
        canvas: this,
        drawImage: () => undefined,
        getImageData: () => {
          throw new DOMException('tainted', 'SecurityError')
        },
      } as never
    })
    const ctx = context()
    ctx.from.appendChild(photo({ left: 0, top: 0, width: 1440, height: 900 }))
    await particleDissolve(ctx)
    expect(waapi.animations.map((a) => a.el)).toEqual([ctx.to])
    expect(ctx.container.querySelector('canvas')).toBeNull()
  })
})
