// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { PARTICLE_PRESETS } from '../ambient/presets'
import { setHidden, stubCanvas, stubIntersection } from '../ambient/test-canvas'
import { WALLPAPER_IDS, WALLPAPERS, type WallpaperId } from './catalog'
import { LiveWallpaper } from './LiveWallpaper'
import { WALLPAPER_LOADERS } from './registry'

// A wallpaper's lazy chunk is transformed on its first load here: give it time on a busy machine.
const LOAD = { timeout: 15_000 }
vi.setConfig({ testTimeout: 30_000 })

let raf: ReturnType<typeof vi.fn>
let cancel: ReturnType<typeof vi.fn>

/** matchMedia: `reduced` answers prefers-reduced-motion, `coarse` the touch pointer query. */
function media({ reduced = false, coarse = false } = {}) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: (reduced && query.includes('reduced-motion')) || (coarse && query.includes('coarse')),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never
}

/** The viewport the fixed layer fills (jsdom lays nothing out): every element reports this size. */
function viewport(width: number, height: number, cores = 8) {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(height)
  Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: cores })
}

/** Renders the wallpaper and waits for its lazy chunk: the frame is in. */
async function shown(id: WallpaperId = 'rose-garden', mode: 'light' | 'dark' = 'light') {
  const view = render(<LiveWallpaper id={id} mode={mode} />)
  await waitFor(() => expect(view.container.querySelector('[data-wallpaper-frame]')).not.toBeNull(), LOAD)
  return view
}

/** The particle count the falling layer seeds with, for `id` on the current device. */
async function seededCount(id: WallpaperId): Promise<number> {
  const preset = PARTICLE_PRESETS[WALLPAPERS[id].falling.kind]
  const spy = vi.spyOn(preset, 'factory')
  const view = await shown(id)
  await waitFor(() => expect(spy).toHaveBeenCalled())
  const count = spy.mock.calls[0]![2]
  view.unmount()
  spy.mockRestore()
  return count
}

beforeEach(() => {
  media()
  viewport(1440, 900)
  stubCanvas()
  stubIntersection()
  setHidden(false)
  raf = vi.fn(() => 1)
  cancel = vi.fn()
  vi.stubGlobal('requestAnimationFrame', raf)
  vi.stubGlobal('cancelAnimationFrame', cancel)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('LiveWallpaper', () => {
  it('is a decorative layer: aria-hidden, never takes the pointer, marked as the wallpaper part', async () => {
    const { container } = await shown('sakura-spring', 'dark')
    const root = container.firstElementChild as HTMLElement
    expect(root.getAttribute('aria-hidden')).toBe('true')
    expect(root.dataset.part).toBe('wallpaper')
    expect(root.dataset.wallpaper).toBe('sakura-spring')
    expect(root.dataset.mode).toBe('dark')
    expect(root.style.pointerEvents).toBe('none')
    expect(root.querySelector('a, button, input, [tabindex]')).toBeNull()
  })

  it('paints the mode wash from the catalogue colours', async () => {
    const { container } = await shown('lotus-pond', 'dark')
    const root = container.firstElementChild as HTMLElement
    const { wash } = WALLPAPERS['lotus-pond']
    expect(root.style.getPropertyValue('--wp-wash-top')).toBe(wash.dark.top)
    expect(root.style.getPropertyValue('--wp-wash-centre')).toBe(wash.dark.centre)
    expect(root.style.getPropertyValue('--wp-wash-bottom')).toBe(wash.dark.bottom)
  })

  it('shows a still fallback while its own lazy chunk loads, then the frame', async () => {
    let release: () => void = () => undefined
    const gate = new Promise<void>((r) => (release = r))
    const original = WALLPAPER_LOADERS['love-letters']
    const spy = vi.spyOn(WALLPAPER_LOADERS, 'love-letters').mockImplementation(() => gate.then(original))
    // the lazy component reads the loader on first render: a fresh id keeps React's lazy cache clean
    const { container } = render(<LiveWallpaper id="love-letters" mode="light" />)
    expect(container.querySelector('[data-wallpaper-still]')).not.toBeNull()
    expect(container.querySelector('[data-wallpaper-frame]')).toBeNull()
    await act(async () => release())
    await waitFor(() => expect(container.querySelector('[data-wallpaper-frame]')).not.toBeNull(), LOAD)
    expect(container.querySelector('[data-wallpaper-still]')).toBeNull()
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('every wallpaper is a dynamic import of its own module', () => {
    for (const id of WALLPAPER_IDS) {
      // vitest rewrites import() to its own dynamic-import helper; the path stays
      expect(WALLPAPER_LOADERS[id].toString()).toMatch(new RegExp(`import\\w*\\(.*art/${id}\\b`))
    }
  })

  it('draws a frame on all four edges and four corners', async () => {
    const { container } = await shown('rose-garden')
    for (const edge of ['top', 'right', 'bottom', 'left']) expect(container.querySelector(`[data-edge="${edge}"]`)).not.toBeNull()
    expect(container.querySelectorAll('[data-corner]')).toHaveLength(4)
  })

  it('under reduced motion: one still frame of the falling layer, no loop, and the sway is marked still', async () => {
    media({ reduced: true })
    const preset = PARTICLE_PRESETS[WALLPAPERS['winter-rose'].falling.kind]
    const frames = vi.fn()
    vi.spyOn(preset, 'factory').mockImplementation(() => ({ frame: frames }))
    const { container } = await shown('winter-rose')
    await waitFor(() => expect(frames).toHaveBeenCalledTimes(1))
    expect(raf).not.toHaveBeenCalled()
    expect((container.firstElementChild as HTMLElement).dataset.still).toBe('')
  })

  it('pauses when the tab is hidden and resumes when it is shown', async () => {
    const { container } = await shown('rose-garden')
    await waitFor(() => expect(raf).toHaveBeenCalled())
    const root = container.firstElementChild as HTMLElement
    expect(root.dataset.paused).toBeUndefined()
    const requested = raf.mock.calls.length

    act(() => setHidden(true))
    expect(cancel).toHaveBeenCalled()
    expect(raf.mock.calls.length).toBe(requested)
    expect(root.dataset.paused).toBe('')

    act(() => setHidden(false))
    expect(raf.mock.calls.length).toBeGreaterThan(requested)
    expect(root.dataset.paused).toBeUndefined()
  })

  it('keeps moving while the page scrolls (sway and falling layer stay live)', async () => {
    const { container } = await shown('rose-garden')
    await waitFor(() => expect(raf).toHaveBeenCalled())
    const root = container.firstElementChild as HTMLElement
    const cancelled = cancel.mock.calls.length
    act(() => {
      document.body.dispatchEvent(new Event('scroll'))
    })
    expect(root.dataset.paused).toBeUndefined()
    expect(cancel.mock.calls.length).toBe(cancelled)
  })

  it('no falling layer at all on a light-effects device (touch, few cores, data saver); the frame stays', async () => {
    media({ coarse: true })
    const { container } = await shown('sakura-spring')
    expect(container.querySelector('canvas')).toBeNull()
    expect(container.querySelector('[data-wallpaper-frame]')).not.toBeNull()
  })

  it('the falling layer paints at most 30 frames a second, at a pixel ratio of 1 at most', async () => {
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 2 })
    try {
      const frames = vi.fn()
      vi.spyOn(PARTICLE_PRESETS[WALLPAPERS['lotus-pond'].falling.kind], 'factory').mockImplementation(() => ({ frame: frames }))
      const { container } = await shown('lotus-pond')
      await waitFor(() => expect(raf).toHaveBeenCalled())
      expect(container.querySelector('canvas')!.width).toBe(1440)
      const loop = raf.mock.calls.at(-1)![0] as FrameRequestCallback
      const start = performance.now()
      frames.mockClear()
      for (const at of [16.7, 33.4, 50.1, 66.8]) loop(start + at)
      expect(frames).toHaveBeenCalledTimes(2)
    } finally {
      Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 1 })
    }
  })

  it('lowers the density on a phone', async () => {
    const desktop = await seededCount('sakura-spring')
    viewport(390, 844)
    const phone = await seededCount('sakura-spring')
    expect(phone).toBeLessThan(desktop * 0.7)
  })

  it('few cores count as a light-effects device too: no falling layer', async () => {
    viewport(1440, 900, 4)
    const { container } = await shown('sakura-spring')
    expect(container.querySelector('canvas')).toBeNull()
  })

  it('asks the network for nothing, for any of the 15', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const open = vi.spyOn(XMLHttpRequest.prototype, 'open')
    for (const id of WALLPAPER_IDS) {
      const view = await shown(id, 'dark')
      expect(view.container.querySelector('image, iframe, video, audio, link, script, source, object, embed')).toBeNull()
      // the frame's pieces are images, but only of SVG drawn here: inline data, nothing fetched
      const imgs = [...view.container.querySelectorAll('img')]
      expect(imgs.length).toBeGreaterThan(0)
      for (const img of imgs) {
        const src = img.getAttribute('src') ?? ''
        expect(src.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true)
        const svg = decodeURIComponent(src.slice(src.indexOf(',') + 1))
        expect(svg).not.toMatch(/url\((?!#)|href=|<image\b|@import/)
        // the one URL an SVG document carries is its namespace name, which is never fetched
        expect(svg.replaceAll('http://www.w3.org/2000/svg', '')).not.toMatch(/https?:\/\//)
      }
      expect(view.container.innerHTML.replace(/ src="data:image\/svg\+xml[^"]*"/g, '')).not.toMatch(/url\((?!#)/)
      view.unmount()
    }
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(open).not.toHaveBeenCalled()
  }, 120_000)
})
