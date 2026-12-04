// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { setHidden, stubCanvas } from '../ambient/test-canvas'
import { createSlotPool } from '../preview/liveSlots'
import { WALLPAPER_IDS, WALLPAPERS } from './catalog'
import { WallpaperPicker } from './WallpaperPicker'

beforeEach(() => {
  window.matchMedia = vi.fn((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as never
  stubCanvas()
  setHidden(false)
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('WallpaperPicker', () => {
  it('offers the fifteen by name as one radio group, and "none" when asked to', () => {
    render(<WallpaperPicker label="Wallpaper" mode="light" value="" noneLabel="None: the theme's background" onChange={() => undefined} />)
    const group = screen.getByRole('group', { name: 'Wallpaper' })
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(16)
    expect(group.contains(radios[0]!)).toBe(true)
    expect((screen.getByRole('radio', { name: "None: the theme's background" }) as HTMLInputElement).checked).toBe(true)
    for (const id of WALLPAPER_IDS) expect((screen.getByRole('radio', { name: WALLPAPERS[id].label }) as HTMLInputElement).checked).toBe(false)
  })

  it('without "none" it offers exactly the fifteen, the current one checked', () => {
    render(<WallpaperPicker label="Light wallpaper" mode="light" value="lotus-pond" onChange={() => undefined} />)
    expect(screen.getAllByRole('radio')).toHaveLength(15)
    expect((screen.getByRole('radio', { name: 'Lotus pond' }) as HTMLInputElement).checked).toBe(true)
  })

  it('picking one reports its id; picking none reports the empty choice', () => {
    const onChange = vi.fn()
    render(<WallpaperPicker label="Wallpaper" mode="dark" value="rose-garden" noneLabel="None" onChange={onChange} />)
    fireEvent.click(screen.getByRole('radio', { name: 'Starry vines' }))
    expect(onChange).toHaveBeenLastCalledWith('starry-vines')
    fireEvent.click(screen.getByRole('radio', { name: 'None' }))
    expect(onChange).toHaveBeenLastCalledWith('')
  })

  it('the previews are decorative, in the mode asked for, and live only up to the pool cap', () => {
    const pool = createSlotPool(2)
    const { container } = render(<WallpaperPicker label="Dark wallpaper" mode="dark" value="rose-garden" onChange={() => undefined} pool={pool} />)
    const thumbs = [...container.querySelectorAll<HTMLElement>('[data-wallpaper-thumb]')]
    expect(thumbs).toHaveLength(15)
    for (const t of thumbs) {
      expect(t.getAttribute('aria-hidden')).toBe('true')
      expect(t.hasAttribute('inert')).toBe(true)
    }
    const walls = [...container.querySelectorAll<HTMLElement>('[data-part="wallpaper"]')]
    expect(walls.every((w) => w.dataset.mode === 'dark')).toBe(true)
    expect(walls.filter((w) => w.dataset.still === undefined)).toHaveLength(2)
    expect(pool.live()).toBe(2)
  })
  it('offers the ready uploaded videos in a "Your videos" group of the same radio group, with the tools under them', () => {
    const onChange = vi.fn()
    const videos = [
      { id: '01JD3X5W8E2R7T9Y4V6H0Q1P2A', name: 'Beach at dusk', ready: true },
      { id: '01JD3X5W8E2R7T9Y4V6H0Q1P2B', name: 'Still uploading', ready: false },
    ]
    const picker = (value: string) => (
      <WallpaperPicker
        label="Wallpaper"
        mode="light"
        value={value as never}
        onChange={onChange}
        videos={videos}
        videoTools={<button type="button">Upload</button>}
      />
    )
    const { container, rerender } = render(picker('video:01JD3X5W8E2R7T9Y4V6H0Q1P2A'))
    const group = screen.getByRole('group', { name: 'Your videos' })
    const beach = screen.getByRole('radio', { name: 'Beach at dusk' }) as HTMLInputElement
    expect(group.contains(beach)).toBe(true)
    expect(beach.checked).toBe(true)
    expect(beach.name).toBe((screen.getByRole('radio', { name: 'Lotus pond' }) as HTMLInputElement).name)
    expect(screen.queryByRole('radio', { name: 'Still uploading' })).toBeNull()
    expect(group.contains(screen.getByRole('button', { name: 'Upload' }))).toBe(true)
    // its preview is the poster until it holds a live slot: never a request for the video itself
    expect(container.querySelector('[data-wallpaper-video] video')).toBeNull()

    fireEvent.click(screen.getByRole('radio', { name: 'Lotus pond' }))
    expect(onChange).toHaveBeenLastCalledWith('lotus-pond')
    rerender(picker('lotus-pond'))
    fireEvent.click(screen.getByRole('radio', { name: 'Beach at dusk' }))
    expect(onChange).toHaveBeenLastCalledWith('video:01JD3X5W8E2R7T9Y4V6H0Q1P2A')
  })

  it('says so when no video can be chosen yet, and has no group at all without a list', () => {
    const { unmount } = render(<WallpaperPicker label="Wallpaper" mode="light" value="" onChange={() => undefined} videos={[]} />)
    expect(screen.getByText('No videos to choose yet.')).toBeTruthy()
    unmount()
    render(<WallpaperPicker label="Wallpaper" mode="light" value="" onChange={() => undefined} />)
    expect(screen.queryByRole('group', { name: 'Your videos' })).toBeNull()
  })
})
