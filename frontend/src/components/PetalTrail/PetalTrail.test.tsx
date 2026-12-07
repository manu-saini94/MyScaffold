// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, createEvent, fireEvent, render } from '@testing-library/react'
import { startTrail, type TrailKind } from '../../features/scenes/theme/cursor/trail'
import { PetalTrail } from './PetalTrail'

const RED = 'rgb(1, 2, 3)'
const WHITE = 'rgb(4, 5, 6)'

let frames: FrameRequestCallback[]
let cancel: ReturnType<typeof vi.fn>
let calls: { name: string; args: number[] }[]
let fills: unknown[]
let tokens: Record<string, string>
let fine: boolean
let reduced: boolean
let clock: number
let frameTime: number

beforeEach(() => {
  frames = []
  calls = []
  fills = []
  tokens = { '--accent': RED, '--night-ink': WHITE }
  fine = true
  reduced = false
  clock = 1000
  frameTime = performance.now()
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes('reduced-motion') ? reduced : fine,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    () => ({ getPropertyValue: (name: string) => tokens[name] ?? '' }) as unknown as CSSStyleDeclaration,
  )
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k in t ? t[k] : (...args: number[]) => void calls.push({ name: k, args })),
    set: (t, k: string, v) => {
      if (k === 'fillStyle') fills.push(v)
      t[k] = v
      return true
    },
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
  cancel = vi.fn()
  vi.stubGlobal('cancelAnimationFrame', cancel)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function move(target: Element, pointerType = 'mouse') {
  const event = createEvent.pointerMove(target)
  clock += 200
  Object.defineProperties(event, {
    pointerType: { value: pointerType },
    clientX: { value: 100 },
    clientY: { value: 100 },
    timeStamp: { value: clock },
  })
  fireEvent(target, event)
}

/** Runs the next queued frame 40ms after the previous one. */
function runFrame() {
  frameTime += 40
  frames.shift()?.(frameTime)
}

const named = (name: string) => calls.filter((c) => c.name === name)
const root = () => document.documentElement

describe('PetalTrail gate', () => {
  it('mounts a hidden-from-assistive-tech canvas on a fine pointer', () => {
    const { container } = render(<PetalTrail tone="site-light" />)
    expect(container.querySelector('canvas')?.getAttribute('aria-hidden')).toBe('true')
  })

  it.each([
    ['a touch or coarse pointer', () => void (fine = false), false],
    ['reduced motion', () => void (reduced = true), false],
    ['a covering world', () => undefined, true],
  ])('renders nothing and never animates under %s', (_label, arrange, covered) => {
    arrange()
    const { container } = render(<PetalTrail tone="site-light" covered={covered} />)
    move(root())
    expect(container.querySelector('canvas')).toBeNull()
    expect(frames).toHaveLength(0)
  })

  it('ignores touch pointer events', () => {
    render(<PetalTrail tone="site-light" />)
    move(root(), 'touch')
    expect(frames).toHaveLength(0)
  })
})

describe('PetalTrail loop and cleanup', () => {
  it('starts the loop on a mouse move and stops it once every petal has faded', () => {
    render(<PetalTrail tone="site-light" />)
    expect(frames).toHaveLength(0)
    move(root())
    expect(frames).toHaveLength(1)
    let ran = 0
    while (frames.length > 0 && ran < 500) {
      runFrame()
      ran++
    }
    expect(frames).toHaveLength(0)
    expect(ran).toBeGreaterThan(20)
  })

  it.each(['unmount', 'covered'])('drops its listeners and frame on %s', (how) => {
    const view = render(<PetalTrail tone="site-light" />)
    move(root())
    const fromRoot = vi.spyOn(root(), 'removeEventListener')
    const fromWindow = vi.spyOn(window, 'removeEventListener')
    if (how === 'unmount') view.unmount()
    else view.rerender(<PetalTrail tone="site-light" covered />)
    expect(cancel).toHaveBeenCalled()
    expect(fromRoot.mock.calls.map(([type]) => type)).toContain('pointermove')
    expect(fromWindow.mock.calls.map(([type]) => type)).toContain('resize')
    frames = []
    move(root())
    expect(frames).toHaveLength(0)
  })
})

describe('petal colours and motion', () => {
  it.each([
    ['white', 0.2, WHITE],
    ['red', 0.8, RED],
  ])('fills a %s petal from its site token', (_label, roll, body) => {
    vi.spyOn(Math, 'random').mockReturnValue(roll)
    render(<PetalTrail tone="site-light" />)
    move(root())
    runFrame()
    expect(fills[0]).toBe(body)
  })

  it('re-reads the tokens when the tone changes', () => {
    const view = render(<PetalTrail tone="site-light" />)
    move(root())
    runFrame()
    expect(new Set(fills)).toEqual(new Set([RED, WHITE]))

    tokens = { '--accent': 'rgb(7, 8, 9)', '--night-ink': 'rgb(10, 11, 12)' }
    view.rerender(<PetalTrail tone="site-dark" />)
    frames = []
    fills = []
    move(root())
    runFrame()
    expect(fills.length).toBeGreaterThan(0)
    expect(fills.every((f) => f === 'rgb(7, 8, 9)' || f === 'rgb(10, 11, 12)')).toBe(true)
  })

  it('tumbles each petal and lets it drift down', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.8)
    render(<PetalTrail tone="site-light" />)
    move(root())
    const seen: { y: number; angle: number; flip: number }[] = []
    for (let n = 0; n < 30; n++) {
      calls = []
      runFrame()
      seen.push({ y: named('translate')[0]!.args[1]!, angle: named('rotate')[0]!.args[0]!, flip: named('scale')[0]!.args[1]! })
    }
    expect(seen.at(-1)!.y).toBeGreaterThan(seen[0]!.y)
    expect(seen.at(-1)!.angle).not.toBeCloseTo(seen[0]!.angle)
    expect(new Set(seen.map((s) => s.flip.toFixed(2))).size).toBeGreaterThan(5)
    expect(named('save').length).toBe(named('restore').length)
  })

  it.each<TrailKind>(['hearts', 'sparkles'])('leaves the %s trail without rotation, still rising', (kind) => {
    const host = document.createElement('div')
    const stop = startTrail(host, document.createElement('canvas'), kind, { accent: RED, glow: WHITE })
    move(host)
    runFrame()
    expect(named('rotate')).toHaveLength(0)
    expect(named('save')).toHaveLength(0)
    expect(named('moveTo')[0]!.args[1]!).toBeLessThan(110)
    stop()
  })
})
