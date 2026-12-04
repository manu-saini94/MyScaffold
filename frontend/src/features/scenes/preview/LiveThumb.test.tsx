// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { bootThemeLayers } from '../../../themes/layers'
import { sceneThemeSchema } from '../theme/schema'
import { createSlotPool, NEAR_MARGIN } from './liveSlots'
import { LiveThumb } from './LiveThumb'

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
// twilight-blend: the merged ambient layer and a vignette overlay
const TWILIGHT = sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, 'twilight-blend.json'), 'utf8'))).definition

type Callback = (entries: Partial<IntersectionObserverEntry>[]) => void
/** The card's two observers: "near" (a screen's margin, builds the sample) and "on screen" (asks for a live slot). */
let observers: { callback: Callback; near: boolean }[] = []
const drive = (near: boolean, value: boolean) =>
  act(() => observers.filter((o) => o.near === near).forEach((o) => o.callback([{ isIntersecting: value }])))
const nearScreen = (value: boolean) => drive(true, value)
const fire = (onScreen: boolean) => drive(false, onScreen)
class StubObserver {
  constructor(callback: Callback, options?: IntersectionObserverInit) {
    observers.push({ callback, near: options?.rootMargin === NEAR_MARGIN })
  }
  observe() {}
  disconnect() {}
}

beforeEach(() => {
  observers = []
  localStorage.clear()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  bootThemeLayers()
  vi.stubGlobal('IntersectionObserver', StubObserver)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const thumb = (pool = createSlotPool(8)) =>
  render(<LiveThumb scene={{ theme: TWILIGHT, layout: null, title: 'Twilight' }} photos={[]} modes={['light', 'dark']} pool={pool} />)

describe('LiveThumb', () => {
  it("a theme card whose background is an uploaded video never plays it, even holding a live slot", () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve())
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
    Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 8 })
    const video = 'video:01JD3X5W8E2R7T9Y4V6H0Q1P2A' as const
    const theme = { ...TWILIGHT, background: { type: 'live' as const, value: { light: video, dark: video } } }
    const { container } = render(<LiveThumb scene={{ theme, layout: null, title: 'Sea' }} photos={[]} modes={['light']} pool={createSlotPool(8)} />)
    nearScreen(true)
    fire(true)
    expect(container.querySelector('[data-live]')).not.toBeNull()
    expect(container.querySelector('[data-wallpaper-video]')).not.toBeNull()
    expect(play).not.toHaveBeenCalled()
    vi.restoreAllMocks()
  })

  it('far from the screen it builds no sample, only its two sized frames; near the screen it builds them', () => {
    const { container } = thumb()
    const frames = container.firstElementChild!
    expect(frames.children).toHaveLength(2)
    expect(container.querySelector('[data-theme-scope]')).toBeNull()
    nearScreen(true)
    expect(container.querySelectorAll('[data-theme-scope]')).toHaveLength(2)
    nearScreen(false)
    expect(frames.children).toHaveLength(2)
    expect(container.querySelector('[data-theme-scope]')).toBeNull()
  })

  /** A box that scrolls on `axis`: its overflow style says so and its content is longer than it. */
  const scrollerOf = (axis: 'x' | 'y') => {
    const el = document.createElement('div')
    // a box scrolling sideways computes overflow-y `auto` too (CSS turns `visible` into `auto`), as here
    el.style.overflowX = axis === 'x' ? 'auto' : 'visible'
    el.style.overflowY = 'auto'
    const sizes = { clientHeight: 400, scrollHeight: axis === 'y' ? 2000 : 400, clientWidth: 400, scrollWidth: axis === 'x' ? 2000 : 400 }
    for (const [key, value] of Object.entries(sizes)) Object.defineProperty(el, key, { configurable: true, value })
    return el
  }

  const nearRoots = () => {
    const roots: (Element | Document | null | undefined)[] = []
    vi.stubGlobal('IntersectionObserver', class extends StubObserver {
      constructor(callback: Callback, options?: IntersectionObserverInit) {
        super(callback, options)
        if (options?.rootMargin === NEAR_MARGIN) roots.push(options.root)
      }
    })
    return roots
  }

  it('watches for "near" from its own scroll box, a screen ahead', () => {
    const scroller = scrollerOf('y')
    document.body.appendChild(scroller)
    const roots = nearRoots()
    render(<LiveThumb scene={{ theme: TWILIGHT, layout: null, title: 'Twilight' }} photos={[]} pool={createSlotPool(8)} />, { container: scroller })
    expect(roots).toEqual([scroller])
    expect(NEAR_MARGIN).toBe('100% 0px')
    scroller.remove()
  })

  it('a row that scrolls only sideways is not its scroll box: the page box around it is', () => {
    const page = scrollerOf('y')
    const row = scrollerOf('x')
    page.appendChild(row)
    document.body.appendChild(page)
    const roots = nearRoots()
    render(<LiveThumb scene={{ theme: TWILIGHT, layout: null, title: 'Twilight' }} photos={[]} pool={createSlotPool(8)} />, { container: row })
    expect(roots).toEqual([page])
    page.remove()
  })

  it('while waiting for a slot it shows the still sample in the theme: text, cards and colours, no ambient or overlays', () => {
    const { container } = thumb()
    nearScreen(true)
    const scopes = [...container.querySelectorAll<HTMLElement>('[data-theme-scope]')]
    expect(scopes.map((s) => s.style.getPropertyValue('--scene-bg'))).toEqual([TWILIGHT.palette.light.bg, TWILIGHT.palette.dark.bg])
    expect(container.querySelectorAll('h1')).toHaveLength(2)
    expect(container.querySelector('[data-ambient]')).toBeNull()
    expect(container.querySelector('[data-fx]')).toBeNull()
  })

  it('on screen with a slot, its light and dark halves animate on ONE slot', () => {
    const pool = createSlotPool(8)
    const { container } = thumb(pool)
    nearScreen(true)
    fire(true)
    expect(container.querySelectorAll('[data-ambient]')).toHaveLength(2)
    expect(container.querySelectorAll('[data-fx="vignette"]').length).toBeGreaterThan(0)
    expect(pool.live()).toBe(1)
    fire(false)
    expect(container.querySelector('[data-ambient]')).toBeNull()
    expect(pool.live()).toBe(0)
  })
})
