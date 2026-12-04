// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cameraParallax, FAR, planesOf } from './cameraParallax'
import { installFakeWaapi, type FakeWaapi } from './test-waapi'
import type { TransitionContext } from './types'

const H = 800
let waapi: FakeWaapi

/** A chapter layer as SceneScope draws it: a backdrop plane and a content plane. */
function chapter(): HTMLElement {
  const el = document.createElement('div')
  el.innerHTML = '<div data-theme-scope=""><div data-part="backdrop"></div><div data-part="content"><h1>A chapter</h1></div></div>'
  return el
}

function context(from: HTMLElement, to: HTMLElement): TransitionContext {
  const container = document.createElement('div')
  container.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1200, height: H }) as DOMRect
  container.append(from, to)
  document.body.appendChild(container)
  return { from, to, container, fromTheme: null, toTheme: null, reducedMotion: false, durationMs: 1400, easing: 'linear' }
}

const moves = (el: Element) => waapi.animations.filter((a) => a.el === el).map((a) => a.keyframes.map((k) => k.transform))
const part = (layer: HTMLElement, name: string) => layer.querySelector(`[data-part="${name}"]`)!

const device = (light: boolean) => {
  vi.stubGlobal('navigator', { ...navigator, hardwareConcurrency: 8, connection: { saveData: light } })
  window.matchMedia = ((query: string) => ({ matches: false, media: query })) as unknown as typeof window.matchMedia
}

beforeEach(() => {
  waapi = installFakeWaapi('auto')
  device(false)
})

afterEach(() => {
  waapi.restore()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('camera-parallax', () => {
  it('finds the depth planes a scene names', () => {
    const layer = chapter()
    expect(planesOf(layer, ['backdrop', 'paint', 'content']).map((el) => el.dataset.part)).toEqual(['backdrop', 'content'])
  })

  it('the next scene rises with the camera while its background lags behind', async () => {
    const ctx = context(chapter(), chapter())
    await cameraParallax(ctx)
    expect(moves(ctx.to)).toEqual([[`translateY(${H}px)`, 'none']])
    expect(moves(part(ctx.to, 'backdrop'))).toEqual([[`translateY(${-(1 - FAR) * H}px)`, 'none']])
    // its content rides with the layer: no extra move
    expect(moves(part(ctx.to, 'content'))).toEqual([])
  })

  it('the current scene leaves upward: its content with the camera, its background at the far rate', async () => {
    const ctx = context(chapter(), chapter())
    await cameraParallax(ctx)
    expect(moves(part(ctx.from, 'content'))).toEqual([['none', `translateY(${-H}px)`]])
    expect(moves(part(ctx.from, 'backdrop'))).toEqual([['none', `translateY(${-FAR * H}px)`]])
    expect(moves(ctx.from)).toEqual([])
  })

  it('moves transforms only, on the effect clock', async () => {
    const ctx = context(chapter(), chapter())
    await cameraParallax(ctx)
    for (const a of waapi.animations) {
      expect(a.keyframes.flatMap(Object.keys).every((k) => k === 'transform')).toBe(true)
      expect(a.options).toMatchObject({ easing: 'linear', duration: 1400, delay: 0 })
    }
  })

  it('a scene without planes moves as a whole at the far rate', async () => {
    const ctx = context(document.createElement('div'), document.createElement('div'))
    await cameraParallax(ctx)
    expect(moves(ctx.from)).toEqual([['none', `translateY(${-FAR * H}px)`]])
    expect(moves(ctx.to)).toEqual([[`translateY(${H}px)`, 'none']])
  })

  it('a light device moves each scene as a whole, nothing inside', async () => {
    device(true)
    const ctx = context(chapter(), chapter())
    await cameraParallax(ctx)
    expect(waapi.animations.map((a) => a.el)).toEqual([ctx.to, ctx.from])
  })
})
