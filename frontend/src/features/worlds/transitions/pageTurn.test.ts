// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copyOf, pageTurn, turn } from './pageTurn'
import { installFakeWaapi, type FakeWaapi } from './test-waapi'
import type { TransitionContext } from './types'

let waapi: FakeWaapi

function layer(key: string): HTMLElement {
  const el = document.createElement('div')
  el.dataset.sceneLayer = key
  el.className = 'layer'
  el.innerHTML = `<div data-theme-scope=""><h1 id="heading-${key}">Chapter ${key}</h1><a href="#x" id="link-${key}">A link</a></div>`
  return el
}

function context(over: Partial<TransitionContext> = {}): TransitionContext {
  const container = document.createElement('div')
  container.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 600 }) as DOMRect
  const from = layer('a')
  const to = layer('b')
  container.append(from, to)
  document.body.appendChild(container)
  return { from, to, container, fromTheme: null, toTheme: null, reducedMotion: false, durationMs: 1500, easing: 'linear', ...over }
}

const device = (light: boolean) => {
  vi.stubGlobal('navigator', { ...navigator, hardwareConcurrency: light ? 2 : 8, connection: { saveData: false } })
  window.matchMedia = ((query: string) => ({ matches: false, media: query })) as unknown as typeof window.matchMedia
}

beforeEach(() => {
  waapi = installFakeWaapi('manual')
  device(false)
})

afterEach(() => {
  waapi.restore()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('copyOf', () => {
  it('copies a scene without its ids or its stage marker', () => {
    const copy = copyOf(layer('a'))
    expect(copy.querySelector('h1')!.textContent).toBe('Chapter a')
    expect(copy.querySelectorAll('[id]')).toHaveLength(0)
    expect(copy.hasAttribute('data-scene-layer')).toBe(false)
  })
})

describe('page-turn', () => {
  it('turns one two-faced page about the spine: the current scene on the front, the next on the back', () => {
    const ctx = context()
    void pageTurn(ctx)
    const faces = [...ctx.container.querySelectorAll<HTMLElement>('[data-transition-fx][inert]')]
    expect(faces).toHaveLength(2)
    const [front, back] = faces
    expect(front!.querySelector('h1')!.textContent).toBe('Chapter a')
    expect(back!.querySelector('h1')!.textContent).toBe('Chapter b')
    // hidden from assistive tech and the keyboard, and no id appears twice on the page
    for (const face of faces) expect(face.getAttribute('aria-hidden')).toBe('true')
    expect(document.querySelectorAll('#heading-a')).toHaveLength(1)
    expect(document.querySelectorAll('[data-scene-layer]')).toHaveLength(2)

    const spin = (el: Element) => waapi.animations.find((a) => a.el === el)!.keyframes.map((k) => k.transform)
    // one sheet: the back is always the front turned half a circle further, at the same eye distance
    expect(spin(front!)).toEqual([turn(2200, 0), turn(2200, -180)])
    expect(spin(back!)).toEqual([turn(2200, 180), turn(2200, 0)])
  })

  it('lays the next scene’s right half beneath the page for the whole turn', () => {
    const ctx = context()
    void pageTurn(ctx)
    const beneath = waapi.animations.find((a) => a.el === ctx.to)!
    expect(beneath.keyframes).toEqual([{ clipPath: 'inset(0 0 0 50%)' }, { clipPath: 'inset(0 0 0 50%)' }])
  })

  it('moves a shading gradient over each face and casts a shadow on each half', () => {
    const ctx = context()
    void pageTurn(ctx)
    const moving = waapi.animations.filter((a) => a.keyframes.some((k) => String(k.transform ?? '').startsWith('translateX')))
    expect(moving).toHaveLength(2)
    const casts = waapi.animations.filter((a) => a.keyframes.some((k) => String(k.transform ?? '').startsWith('scaleX')))
    expect(casts).toHaveLength(2)
  })

  it('a light device turns the page without the sheen and the cast shadows', () => {
    device(true)
    const ctx = context()
    void pageTurn(ctx)
    expect(waapi.animations).toHaveLength(3) // the next scene beneath, and the two faces
  })

  it('an abort takes the page away at once', async () => {
    const controller = new AbortController()
    const ctx = context({ signal: controller.signal })
    const running = pageTurn(ctx)
    controller.abort()
    await running
    expect(ctx.container.querySelectorAll('[data-transition-fx]')).toHaveLength(0)
    expect([...ctx.container.children]).toEqual([ctx.from, ctx.to])
  })

  it('uses a nearer eye on a narrow stage, never nearer than 600 px', () => {
    const ctx = context()
    ctx.container.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 600 }) as DOMRect
    void pageTurn(ctx)
    const front = ctx.container.querySelector('[data-transition-fx][inert]')!
    expect(waapi.animations.find((a) => a.el === front)!.keyframes[0]!.transform).toBe(turn(600, 0))
  })
})

describe('page-turn colours', () => {
  const MORPH = [{ '--scene-bg': '#111111' }, { '--scene-bg': '#eeeeee' }]
  const TIMING = { delay: 0, duration: 1500, easing: 'linear', fill: 'both' }
  /** Gives the next scene's theme scope these scripted animations; returns the page copies' scopes. */
  const withMorphs = (ctx: TransitionContext, live: { currentTime: number; playState: string }[]) => {
    const scope = ctx.to.querySelector('[data-theme-scope]') as HTMLElement
    const animations = live.map((a) => ({ ...a, effect: { getKeyframes: () => MORPH, getTiming: () => TIMING } }))
    scope.getAnimations = () => animations as unknown as Animation[]
  }
  const mirrors = (ctx: TransitionContext) => {
    const copies = [...ctx.container.querySelectorAll('[data-transition-fx] [data-theme-scope]')]
    return waapi.animations.filter((a) => copies.includes(a.el))
  }

  it('the mirror starts where the live morph is, and holds still when the live one is paused', () => {
    const ctx = context()
    withMorphs(ctx, [{ currentTime: 600, playState: 'running' }, { currentTime: 450, playState: 'paused' }])
    void pageTurn(ctx)
    const [running, paused] = mirrors(ctx)
    expect([running!.currentTime, running!.paused]).toEqual([600, false])
    expect([paused!.currentTime, paused!.paused]).toEqual([450, true])
  })

  it('the mirrored morph is cancelled when the turn ends, and when it is aborted', async () => {
    const ended = context()
    withMorphs(ended, [{ currentTime: 0, playState: 'running' }])
    const turning = pageTurn(ended)
    const [mirror] = mirrors(ended)
    for (const a of waapi.animations) if (a !== mirror) a.finish()
    await turning
    expect(mirror!.state).toBe('cancelled')

    document.body.innerHTML = ''
    const controller = new AbortController()
    const aborted = context({ signal: controller.signal })
    withMorphs(aborted, [{ currentTime: 0, playState: 'running' }])
    const stopping = pageTurn(aborted)
    const [cut] = mirrors(aborted)
    controller.abort()
    await stopping
    expect(cut!.state).toBe('cancelled')
  })

  it("the page's back plays the next scene's colour morph in step with the scene beneath (CSS loops stay the copy's own)", () => {
    const ctx = context()
    const live = ctx.to.querySelector('[data-theme-scope]') as HTMLElement
    const morph = [{ '--scene-bg': '#111111' }, { '--scene-bg': '#eeeeee' }]
    const timing = { delay: 0, duration: 1500, easing: 'linear', fill: 'both' }
    const animations = [
      { effect: { getKeyframes: () => morph, getTiming: () => timing }, currentTime: 0, playState: 'running' },
      { animationName: 'drift', effect: { getKeyframes: () => [{ opacity: 1 }], getTiming: () => timing }, currentTime: 0, playState: 'running' },
    ]
    live.getAnimations = () => animations as unknown as Animation[]
    void pageTurn(ctx)
    const copies = [...ctx.container.querySelectorAll('[data-transition-fx] [data-theme-scope]')]
    const mirrored = waapi.animations.filter((a) => copies.includes(a.el))
    expect(mirrored).toHaveLength(1)
    expect(mirrored[0]!.keyframes).toEqual(morph)
    expect(mirrored[0]!.options).toMatchObject({ duration: 1500, easing: 'linear' })
  })
})
