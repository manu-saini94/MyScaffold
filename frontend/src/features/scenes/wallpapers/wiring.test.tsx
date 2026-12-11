// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { bootThemeLayers } from '../../../themes/layers'
import { setHidden, stubCanvas, stubIntersection } from '../ambient/test-canvas'
import { SceneLayerContext } from '../sceneLayer'
import { SceneScope } from '../theme/SceneScope'
import { sceneThemeSchema, type ThemeDefinition } from '../theme/schema'
import { chapterLook, parseWallpaper, withWallpaper } from './chapterTheme'
import { WallpaperScope } from './WallpaperScope'
import { LiveThumb } from '../preview/LiveThumb'
import { createSlotPool } from '../preview/liveSlots'

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const load = (id: string): ThemeDefinition =>
  sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, `${id}.json`), 'utf8'))).definition
const AURORA = load('aurora-night')
const LIVE: ThemeDefinition = { ...AURORA, background: { type: 'live', value: { light: 'rose-garden', dark: 'jasmine-night' } } }

function media({ reduced = false } = {}) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: reduced && query.includes('reduced-motion'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never
}

let io: ReturnType<typeof stubIntersection>

beforeEach(() => {
  localStorage.clear()
  media()
  bootThemeLayers()
  stubCanvas()
  io = stubIntersection()
  setHidden(false)
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('a chapter wallpaper', () => {
  it('parses only one of the fifteen', () => {
    expect(parseWallpaper('lotus-pond')).toBe('lotus-pond')
    for (const bad of ['tulip-field', '', null, undefined, 3, { id: 'lotus-pond' }]) expect(parseWallpaper(bad)).toBeNull()
  })

  it('overrides the theme background in both modes, and leaves the rest of the theme alone', () => {
    const t = withWallpaper(AURORA, 'lantern-festival')
    expect(t.background).toEqual({ type: 'live', value: { light: 'lantern-festival', dark: 'lantern-festival' } })
    expect(t.palette).toBe(AURORA.palette)
    expect(t.ambient).toBe(AURORA.ambient)
  })

  it('a chapter wears its theme with the wallpaper in place, or the wallpaper alone over the plain look', () => {
    const raw = { id: 'aurora-night', name: 'Aurora', definition: AURORA }
    expect(chapterLook(raw, 'lotus-pond')).toEqual({ theme: withWallpaper(AURORA, 'lotus-pond'), plainWallpaper: null, plainFrame: null })
    expect(chapterLook(raw, null)).toEqual({ theme: AURORA, plainWallpaper: null, plainFrame: null })
    expect(chapterLook(null, 'lotus-pond')).toEqual({ theme: null, plainWallpaper: 'lotus-pond', plainFrame: null })
    expect(chapterLook(null, 'nope')).toEqual({ theme: null, plainWallpaper: null, plainFrame: null })
    expect(chapterLook({ junk: true }, null)).toEqual({ theme: null, plainWallpaper: null, plainFrame: null })
  })
})

describe('SceneScope with a live background', () => {
  it('draws the mode wallpaper in the backdrop, behind the content, and no ambient layer of its own', async () => {
    const { container } = render(
      <SceneScope theme={LIVE} mode="dark">
        <p>Words</p>
      </SceneScope>,
    )
    const backdrop = container.querySelector('[data-part="backdrop"]')!
    const wallpaper = backdrop.querySelector<HTMLElement>('[data-part="wallpaper"]')!
    expect(wallpaper.dataset.wallpaper).toBe('jasmine-night')
    expect(wallpaper.dataset.mode).toBe('dark')
    expect(container.querySelector('[data-part="content"]')!.contains(wallpaper)).toBe(false)
    expect(container.querySelector('[data-ambient]')).toBeNull()
    await waitFor(() => expect(wallpaper.querySelector('[data-wallpaper-frame]')).not.toBeNull(), { timeout: 15_000 })
  }, 30_000)

  it('a theme with any other background draws no wallpaper', () => {
    const { container } = render(
      <SceneScope theme={AURORA} mode="light">
        <p>Words</p>
      </SceneScope>,
    )
    expect(container.querySelector('[data-part="wallpaper"]')).toBeNull()
    expect(container.querySelector('[data-ambient]')).not.toBeNull()
  })

  it('a still scope (a waiting thumbnail) holds the wallpaper still', () => {
    const { container } = render(
      <SceneScope theme={LIVE} mode="light" wallpaperStill>
        <p>Words</p>
      </SceneScope>,
    )
    expect(container.querySelector<HTMLElement>('[data-part="wallpaper"]')!.dataset.still).toBe('')
  })

  it('the old chapter of a running transition holds its wallpaper still', () => {
    const { container } = render(
      <SceneLayerContext.Provider value={{ headingId: 'h', paused: true }}>
        <SceneScope theme={LIVE} mode="light">
          <p>Words</p>
        </SceneScope>
      </SceneLayerContext.Provider>,
    )
    expect(container.querySelector<HTMLElement>('[data-part="wallpaper"]')!.dataset.paused).toBe('')
  })
})

describe('WallpaperScope (a plain chapter with a wallpaper)', () => {
  it('draws the wallpaper behind the content and leaves the site tokens alone', () => {
    const { container } = render(
      <WallpaperScope id="sakura-spring" mode="light">
        <p>Words</p>
      </WallpaperScope>,
    )
    const wallpaper = container.querySelector<HTMLElement>('[data-part="wallpaper"]')!
    const content = container.querySelector('[data-part="content"]')!
    expect(wallpaper.dataset.wallpaper).toBe('sakura-spring')
    expect(content.textContent).toBe('Words')
    expect(content.contains(wallpaper)).toBe(false)
    expect((container.firstElementChild as HTMLElement).getAttribute('style') ?? '').not.toContain('--text')
  })
})

describe('theme cards (LiveThumb) with a live background', () => {
  it('show the wallpaper in each mode, still until the card holds a live slot', () => {
    const waiting = render(<LiveThumb scene={{ theme: LIVE, layout: null }} photos={[]} modes={['light', 'dark']} pool={createSlotPool(0)} />)
    act(() => io.fire(true))
    const still = [...waiting.container.querySelectorAll<HTMLElement>('[data-part="wallpaper"]')]
    expect(still.map((w) => w.dataset.wallpaper)).toEqual(['rose-garden', 'jasmine-night'])
    expect(still.every((w) => w.dataset.still === '')).toBe(true)
    waiting.unmount()

    const live = render(<LiveThumb scene={{ theme: LIVE, layout: null }} photos={[]} modes={['light']} pool={createSlotPool(1)} />)
    act(() => io.fire(true))
    expect(live.container.querySelector<HTMLElement>('[data-part="wallpaper"]')!.dataset.still).toBeUndefined()
  })

  it('a plain chapter preview with a wallpaper draws it behind the plain look', () => {
    const { container } = render(<LiveThumb scene={{ theme: null, layout: null, wallpaper: 'ocean-bloom' }} photos={[]} modes={['dark']} pool={createSlotPool(1)} />)
    act(() => io.fire(true))
    const wall = container.querySelector<HTMLElement>('[data-part="wallpaper"]')!
    expect(wall.dataset.wallpaper).toBe('ocean-bloom')
    expect(wall.dataset.mode).toBe('dark')
    expect(container.querySelector('[data-theme-scope]')).toBeNull()
  })
})

