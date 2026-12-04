// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { setHidden, stubIntersection } from '../ambient/test-canvas'
import { SceneLayerContext } from '../sceneLayer'
import { LiveWallpaper } from './LiveWallpaper'
import { PLAIN_VIDEO_SHOW, VIDEO_SHOW } from './videos'

const ID = '01JD3X5W8E2R7T9Y4V6H0Q1P2A'
const REF = `video:${ID}` as const

let play: ReturnType<typeof vi.fn>
let pause: ReturnType<typeof vi.fn>

function media({ reduced = false, coarse = false } = {}) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: (reduced && query.includes('reduced-motion')) || (coarse && query.includes('coarse')),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never
}

beforeEach(() => {
  media()
  Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 8 })
  stubIntersection()
  setHidden(false)
  // jsdom has no media playback: count the calls instead
  play = vi.fn(() => Promise.resolve())
  pause = vi.fn()
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play as never)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause as never)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const root = (c: HTMLElement) => c.firstElementChild as HTMLElement

describe('an uploaded video as the live wallpaper', () => {
  it('is a muted, looping, inline video from our own origin, with its poster, and nothing else', () => {
    const { container } = render(<LiveWallpaper id={REF} mode="light" />)
    const video = container.querySelector('video')!
    expect(video.getAttribute('src')).toBe(`/api/media/${ID}/video`)
    expect(video.getAttribute('poster')).toBe(`/api/media/${ID}/poster`)
    expect(video.muted).toBe(true)
    expect(video.loop).toBe(true)
    expect(video.autoplay).toBe(true)
    expect(video.hasAttribute('playsinline')).toBe(true)
    expect(video.getAttribute('preload')).toBe('metadata')
    expect(container.innerHTML).not.toMatch(/blob:|data:|https?:/)
    expect(container.querySelector('source, track, audio, iframe')).toBeNull()
    const r = root(container)
    expect(r.getAttribute('aria-hidden')).toBe('true')
    expect(r.dataset.part).toBe('wallpaper')
    expect(r.dataset.wallpaperVideo).toBe(ID)
    expect(r.style.pointerEvents).toBe('none')
    expect(play).toHaveBeenCalled()
  })

  it('lays the soft veil behind the column, denser for a plain chapter', () => {
    const themed = render(<LiveWallpaper id={REF} mode="light" />)
    expect(themed.container.querySelector('[data-veil]')).not.toBeNull()
    expect(root(themed.container).style.getPropertyValue('--wp-veil-strength')).toBe(`${Math.round((1 - VIDEO_SHOW) * 100)}%`)
    expect(root(themed.container).style.getPropertyValue('--wp-veil')).toBe('var(--scene-bg, var(--bg))')
    themed.unmount()
    const plain = render(<LiveWallpaper id={REF} mode="light" plain />)
    expect(root(plain.container).style.getPropertyValue('--wp-veil-strength')).toBe(`${Math.round((1 - PLAIN_VIDEO_SHOW) * 100)}%`)
    expect(root(plain.container).style.getPropertyValue('--wp-veil')).toBe('var(--bg)')
  })

  it('shows the poster only under reduced motion: no video element at all', () => {
    media({ reduced: true })
    const { container } = render(<LiveWallpaper id={REF} mode="dark" />)
    expect(container.querySelector('video')).toBeNull()
    expect(container.querySelector('img')!.getAttribute('src')).toBe(`/api/media/${ID}/poster`)
    expect(root(container).dataset.still).toBe('')
    expect(play).not.toHaveBeenCalled()
  })

  it('shows the poster only on a phone, a slow device or with the data saver, and as a still preview', () => {
    media({ coarse: true })
    const phone = render(<LiveWallpaper id={REF} mode="light" />)
    expect(phone.container.querySelector('video')).toBeNull()
    phone.unmount()

    media()
    Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 4 })
    const slow = render(<LiveWallpaper id={REF} mode="light" />)
    expect(slow.container.querySelector('video')).toBeNull()
    slow.unmount()

    Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 8 })
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } })
    try {
      const saver = render(<LiveWallpaper id={REF} mode="light" />)
      expect(saver.container.querySelector('video')).toBeNull()
      saver.unmount()
    } finally {
      Object.defineProperty(navigator, 'connection', { configurable: true, value: undefined })
    }

    const still = render(<LiveWallpaper id={REF} mode="light" still />)
    expect(still.container.querySelector('video')).toBeNull()
    expect(still.container.querySelector('img')).not.toBeNull()
  })

  it('pauses in a hidden tab and plays again when shown', () => {
    const { container } = render(<LiveWallpaper id={REF} mode="light" />)
    expect(play).toHaveBeenCalledTimes(1)
    act(() => setHidden(true))
    expect(pause).toHaveBeenCalledTimes(1)
    expect(root(container).dataset.paused).toBe('')
    act(() => setHidden(false))
    expect(play).toHaveBeenCalledTimes(2)
    expect(root(container).dataset.paused).toBeUndefined()
  })

  it('keeps playing while the page scrolls', () => {
    const { container } = render(<LiveWallpaper id={REF} mode="light" />)
    const plays = play.mock.calls.length
    act(() => {
      document.body.dispatchEvent(new Event('scroll'))
    })
    expect(pause).not.toHaveBeenCalled()
    expect(play.mock.calls.length).toBe(plays)
    expect(root(container).dataset.paused).toBeUndefined()
  })

  it('pauses as the old chapter of a running transition', () => {
    const view = render(
      <SceneLayerContext.Provider value={{ headingId: 'h', paused: false }}>
        <LiveWallpaper id={REF} mode="light" />
      </SceneLayerContext.Provider>,
    )
    expect(play).toHaveBeenCalledTimes(1)
    view.rerender(
      <SceneLayerContext.Provider value={{ headingId: 'h', paused: true }}>
        <LiveWallpaper id={REF} mode="light" />
      </SceneLayerContext.Provider>,
    )
    expect(pause).toHaveBeenCalledTimes(1)
  })

  it('a reference that is not a video id draws nothing', () => {
    const { container } = render(<LiveWallpaper id={'video:../../etc' as never} mode="light" />)
    expect(container.innerHTML).toBe('')
  })
})
