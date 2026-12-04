// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { lerpPoint, magneticCursor, PULL, pulledTransform, START_SCALE } from './magneticCursor'
import { installFakeWaapi, type FakeWaapi } from './test-waapi'
import type { TransitionContext } from './types'

let waapi: FakeWaapi

function context(over: Partial<TransitionContext> = {}): TransitionContext {
  const container = document.createElement('div')
  container.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 600 }) as DOMRect
  const from = document.createElement('div')
  const to = document.createElement('div')
  container.append(from, to)
  document.body.appendChild(container)
  return { from, to, container, fromTheme: null, toTheme: null, reducedMotion: false, durationMs: 1400, easing: 'linear', ...over }
}

/** The device: a desktop mouse (`fine`) or a touch screen, and whether it counts as light. */
function device({ fine, light = false }: { fine: boolean; light?: boolean }) {
  vi.stubGlobal('navigator', { ...navigator, hardwareConcurrency: light ? 4 : 8, connection: { saveData: false } })
  window.matchMedia = ((query: string) => ({
    matches: query === '(hover: hover) and (pointer: fine)' ? fine : query === '(pointer: coarse)' ? !fine : false,
    media: query,
  })) as unknown as typeof window.matchMedia
}

const moveListeners = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.filter(([type]) => type === 'pointermove')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
  waapi = installFakeWaapi('manual')
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  waapi.restore()
  document.body.innerHTML = ''
})

describe('the pull', () => {
  it('closes a share of the gap each frame', () => {
    expect(lerpPoint({ x: 0, y: 0 }, { x: 100, y: -50 }, 0.25)).toEqual({ x: 25, y: -12.5 })
  })

  it('starts small at the point and ends exactly at rest', () => {
    expect(pulledTransform({ x: 100, y: 100 }, { x: 500, y: 300 }, 0)).toBe(`translate(-400.0px, -200.0px) scale(${START_SCALE.toFixed(4)})`)
    expect(pulledTransform({ x: 100, y: 100 }, { x: 500, y: 300 }, 0.5)).toBe('translate(-200.0px, -100.0px) scale(0.5600)')
    expect(pulledTransform({ x: 100, y: 100 }, { x: 500, y: 300 }, 1)).toBe('none')
  })
})

describe('magnetic-cursor', () => {
  it('on a mouse, follows the pointer while it runs and lets go of it after', async () => {
    device({ fine: true })
    const add = vi.spyOn(window, 'addEventListener')
    const remove = vi.spyOn(window, 'removeEventListener')
    const ctx = context()
    const running = magneticCursor(ctx)
    expect(moveListeners(add)).toHaveLength(1)

    const driver = waapi.animations.find((a) => a.el === ctx.to)!
    driver.progress = 0.25
    window.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 900, clientY: 100 }))
    await vi.advanceTimersByTimeAsync(20)
    // one frame: the point moved PULL of the way from the centre toward the pointer
    const x = 500 + (900 - 500) * PULL
    const y = 300 + (100 - 300) * PULL
    expect(ctx.to.style.transform).toBe(pulledTransform({ x, y }, { x: 500, y: 300 }, 0.25))

    waapi.finishAll()
    await running
    expect(moveListeners(remove)).toHaveLength(1)
    expect(moveListeners(remove)[0]![1]).toBe(moveListeners(add)[0]![1])
    expect(ctx.to.getAttribute('style')).toBeNull()
  })

  it('on touch, never listens for the pointer: it grows from the tapped card, still', async () => {
    device({ fine: false })
    const add = vi.spyOn(window, 'addEventListener')
    const ctx = context({ origin: { left: 100, top: 100, width: 200, height: 100 } })
    const running = magneticCursor(ctx)
    expect(moveListeners(add)).toHaveLength(0)
    expect(ctx.to.style.transform).toBe(pulledTransform({ x: 200, y: 150 }, { x: 500, y: 300 }, 0))
    const driver = waapi.animations.find((a) => a.el === ctx.to)!
    driver.progress = 0.5
    await vi.advanceTimersByTimeAsync(20)
    expect(ctx.to.style.transform).toBe(pulledTransform({ x: 200, y: 150 }, { x: 500, y: 300 }, 0.5))
    waapi.finishAll()
    await running
  })

  it('draws the ring on a capable device and goes without it on a light one', async () => {
    device({ fine: true })
    const ctx = context()
    const running = magneticCursor(ctx)
    expect(ctx.container.querySelectorAll('[data-transition-fx]')).toHaveLength(1)
    waapi.finishAll()
    await running
    expect(ctx.container.querySelectorAll('[data-transition-fx]')).toHaveLength(0)

    device({ fine: true, light: true })
    const light = context()
    const lightRun = magneticCursor(light)
    expect(light.container.querySelectorAll('[data-transition-fx]')).toHaveLength(0)
    expect(waapi.animations.filter((a) => a.el === light.from)).toEqual([])
    waapi.finishAll()
    await lightRun
  })

  it('an abort puts the next scene’s own style back and drops the listener', async () => {
    device({ fine: true })
    const remove = vi.spyOn(window, 'removeEventListener')
    const controller = new AbortController()
    const ctx = context({ signal: controller.signal })
    ctx.to.style.paddingTop = '12px'
    const style = ctx.to.getAttribute('style')
    const running = magneticCursor(ctx)
    expect(ctx.to.style.transform).not.toBe('')
    controller.abort()
    await running
    expect(ctx.to.getAttribute('style')).toBe(style)
    expect(moveListeners(remove)).toHaveLength(1)
  })
})
