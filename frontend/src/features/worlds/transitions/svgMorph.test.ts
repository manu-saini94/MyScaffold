// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { morphScale, svgMorph } from './svgMorph'
import { commandsOf, lerpNumbers, numbersOf, pathOf, SEGMENTS, SEQUENCE, shapeAt, SHAPES } from './svgShapes'
import { installFakeWaapi, type FakeWaapi } from './test-waapi'
import type { TransitionContext } from './types'

const STRUCTURE = `M${'C'.repeat(SEGMENTS)}Z`

describe('the svg-morph shapes', () => {
  it.each(Object.keys(SHAPES))('%s is one move, ten cubic segments and a close', (id) => {
    const d = SHAPES[id as keyof typeof SHAPES]
    expect(commandsOf(d)).toBe(STRUCTURE)
    expect(numbersOf(d)).toHaveLength(2 + SEGMENTS * 6)
  })

  it('all three have the same cubic-segment count and command structure, so they morph number by number', () => {
    const structures = new Set(Object.values(SHAPES).map(commandsOf))
    expect([...structures]).toEqual([STRUCTURE])
    expect(SEQUENCE).toEqual(['heart', 'star', 'moon'])
  })

  it('each shape closes on its own start and fits the 100-unit box', () => {
    for (const d of Object.values(SHAPES)) {
      const n = numbersOf(d)
      expect(n.slice(-2)).toEqual(n.slice(0, 2))
      expect(Math.max(...n.map(Math.abs))).toBeLessThanOrEqual(52)
    }
  })

  it('pathOf rebuilds a shape from its numbers', () => {
    for (const d of Object.values(SHAPES)) expect(pathOf(numbersOf(d))).toBe(d)
  })

  it('runs heart, star, moon: each shape at its own mark, the same structure all the way', () => {
    expect(shapeAt(0)).toBe(SHAPES.heart)
    expect(shapeAt(0.5)).toBe(SHAPES.star)
    expect(shapeAt(1)).toBe(SHAPES.moon)
    for (let p = 0; p <= 1; p += 0.05) expect(commandsOf(shapeAt(p)), String(p)).toBe(STRUCTURE)
    // in between it is neither
    expect(shapeAt(0.33)).not.toBe(SHAPES.heart)
    expect(shapeAt(0.33)).not.toBe(SHAPES.star)
  })

  it('lerps each number toward its partner', () => {
    expect(lerpNumbers([0, 10, -4], [10, 20, 4], 0.25)).toEqual([2.5, 12.5, -2])
  })

  it('grows by the same ratio every moment, from the first size to the last', () => {
    expect(morphScale(0, 2, 32)).toBe(2)
    expect(morphScale(0.5, 2, 32)).toBe(8)
    expect(morphScale(1, 2, 32)).toBe(32)
  })
})

describe('svg-morph', () => {
  let waapi: FakeWaapi

  function context(): TransitionContext {
    const container = document.createElement('div')
    container.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 600 }) as DOMRect
    const from = document.createElement('div')
    const to = document.createElement('div')
    container.append(from, to)
    document.body.appendChild(container)
    return { from, to, container, fromTheme: null, toTheme: null, reducedMotion: false, durationMs: 1800, easing: 'linear', origin: { left: 100, top: 500, width: 200, height: 80 } }
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    waapi = installFakeWaapi('manual')
  })

  afterEach(() => {
    vi.useRealTimers()
    waapi.restore()
    document.body.innerHTML = ''
  })

  it('clips the next scene to a heart at the clicked card, rewrites it each frame and ends on a disc', async () => {
    const ctx = context()
    const running = svgMorph(ctx)
    const clip = ctx.container.querySelector('clipPath')!
    const shape = clip.querySelector('path')!
    const outline = ctx.container.querySelectorAll('path')[1]!
    expect(shape.getAttribute('d')).toBe(SHAPES.heart)
    expect(outline.getAttribute('d')).toBe(SHAPES.heart)
    // centred on the card: 100 + 200/2, 500 + 80/2; 22% of the shorter side wide (600 * 0.22 / 100)
    const placed = /^translate\(200 540\) scale\(([\d.]+)\)$/.exec(shape.getAttribute('transform')!)
    expect(Number(placed?.[1])).toBeCloseTo(1.32)

    const driver = waapi.animations.find((a) => a.el === ctx.to)!
    expect(driver.keyframes).toEqual([{ clipPath: `url(#${clip.id})` }, { clipPath: `url(#${clip.id})` }])
    driver.progress = 0.5
    await vi.advanceTimersByTimeAsync(20)
    expect(shape.getAttribute('d')).toBe(SHAPES.star)
    expect(outline.getAttribute('d')).toBe(SHAPES.star)

    const disc = waapi.animations.find((a) => a.el.tagName === 'circle')!
    expect(disc.keyframes).toEqual([{ transform: 'scale(0)' }, { transform: 'scale(0)', offset: 0.7 }, { transform: 'scale(1)' }])
    waapi.finishAll()
    await running
    expect(ctx.container.querySelector('svg')).toBeNull()
  })

  it('an abort stops the frames with the animations', async () => {
    const controller = new AbortController()
    const ctx = { ...context(), signal: controller.signal }
    const running = svgMorph(ctx)
    const driver = waapi.animations.find((a) => a.el === ctx.to)!
    controller.abort()
    await running
    driver.progress = 0.9
    const raf = vi.spyOn(globalThis, 'requestAnimationFrame')
    await vi.advanceTimersByTimeAsync(50)
    expect(raf).not.toHaveBeenCalled()
  })
})
