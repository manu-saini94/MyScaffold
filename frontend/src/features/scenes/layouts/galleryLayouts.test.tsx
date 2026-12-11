// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent } from '@testing-library/react'
import type { ComponentType } from 'react'
import type { Moment } from '../../../types/api'
import { installDomStubs, showAll } from '../../world/test-support'
import DiaryPages from './diary-pages/index'
import { DIARY_PAGES_DEFAULTS } from './diary-pages/params'
import FlowerBloom, { flowers, petalSpots } from './flower-bloom/index'
import { FLOWER_BLOOM_DEFAULTS } from './flower-bloom/params'
import HeroSpotlight from './hero-spotlight/index'
import { HERO_SPOTLIGHT_DEFAULTS } from './hero-spotlight/params'
import JustifiedRows, { justifiedRows } from './justified-rows/index'
import { JUSTIFIED_ROWS_DEFAULTS } from './justified-rows/params'
import MosaicQuilt, { quiltTiles } from './mosaic-quilt/index'
import { MOSAIC_QUILT_DEFAULTS } from './mosaic-quilt/params'
import type { SceneLayoutProps } from './registry'
import { uncroppedAttrs } from './shared/fit'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from './shared/testSupport'
import WaveRibbon, { waveAt } from './wave-ribbon/index'
import { WAVE_RIBBON_DEFAULTS } from './wave-ribbon/params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const SIZES = [
  [1600, 900],
  [900, 1600],
  [1000, 1000],
  [null, null],
] as const

/** Landscape, portrait, square and unknown-size photos in turn. */
const mixed = (count: number): Moment[] =>
  moments(count, true).map((m, i) => {
    const [width, height] = SIZES[i % SIZES.length]!
    return { ...m, media: { ...m.media, width, height } }
  })

type AnyLayout = ComponentType<SceneLayoutProps<never>>
const LAYOUTS = [
  ['hero-spotlight', HeroSpotlight, HERO_SPOTLIGHT_DEFAULTS],
  ['justified-rows', JustifiedRows, JUSTIFIED_ROWS_DEFAULTS],
  ['mosaic-quilt', MosaicQuilt, MOSAIC_QUILT_DEFAULTS],
  ['flower-bloom', FlowerBloom, FLOWER_BLOOM_DEFAULTS],
  ['wave-ribbon', WaveRibbon, WAVE_RIBBON_DEFAULTS],
  ['diary-pages', DiaryPages, DIARY_PAGES_DEFAULTS],
] as unknown as [string, AnyLayout, never][]

const openButtons = (root: HTMLElement) => [...root.querySelectorAll<HTMLButtonElement>('button[aria-label^="Open "]')]

describe.each(LAYOUTS)('%s', (_id, Layout, defaults) => {
  it('says so and finishes at once when the chapter has no photos', () => {
    const { container, onFinished } = renderLayout(Layout, [], defaults)
    expect(onFinished).toHaveBeenCalledTimes(1)
    expect(container.querySelector('p')?.textContent?.length).toBeGreaterThan(0)
    expect(container.querySelectorAll('img')).toHaveLength(0)
  })

  it.each([1, 2, 17])('draws %i mixed photos, every one whole and reachable', (count) => {
    const { container, onFinished, onOpenPhoto } = renderLayout(Layout, mixed(count), defaults)
    const shown = new Set([...container.querySelectorAll('img')].map((img) => img.alt))
    expect(shown.size).toBe(count)
    expect(container.querySelector('[data-fit="cover"]')).toBeNull()
    const buttons = openButtons(container)
    expect(buttons.length).toBeGreaterThan(0)
    expect(buttons.filter((b) => b.tabIndex === 0)).toHaveLength(1)
    fireEvent.click(buttons[0]!)
    expect(onOpenPhoto).toHaveBeenCalledTimes(1)
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('under reduced motion marks itself and moves nothing', () => {
    preferReducedMotion()
    const { container } = renderLayout(Layout, mixed(5), defaults)
    expect(container.querySelector('[data-reduced]')).not.toBeNull()
    const moved = [...container.querySelectorAll<HTMLElement>('[style*="transform"]')].filter((el) => /translate|scale|rotate/.test(el.style.transform))
    expect(moved).toEqual([])
  })

  it('never zooms a photo inside its frame, whatever the params ask', () => {
    const { container } = renderLayout(Layout, mixed(3), { ...(defaults as object), hoverEffect: 'zoom' } as never)
    expect(container.querySelector('[data-hover="zoom"]')).toBeNull()
  })
})

describe('uncroppedAttrs', () => {
  it('turns zoom into lift and leaves the rest', () => {
    expect(uncroppedAttrs({ hoverEffect: 'zoom' }).data['data-hover']).toBe('lift')
    expect(uncroppedAttrs({ hoverEffect: 'tilt' }).data['data-hover']).toBe('tilt')
  })
})

describe('hero spotlight', () => {
  const spotlight = (root: HTMLElement) => root.querySelector('[data-spotlight] img')?.getAttribute('alt')

  it('starts on the favourite; a thumbnail or the arrows change the spotlight, which opens on press', () => {
    const list = mixed(4).map((m, i) => ({ ...m, favourite: i === 2 }))
    const { container, onOpenPhoto } = renderLayout(HeroSpotlight, list, HERO_SPOTLIGHT_DEFAULTS)
    expect(spotlight(container)).toBe('Moment 3')
    const thumb = (n: number) => container.querySelector<HTMLButtonElement>(`button[aria-label="Show Moment ${n}"]`)!
    fireEvent.click(thumb(1))
    expect(spotlight(container)).toBe('Moment 1')
    focusOn(thumb(1))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe('Show Moment 2')
    expect(spotlight(container)).toBe('Moment 2')
    fireEvent.click(openButtons(container)[0]!)
    expect(onOpenPhoto).toHaveBeenCalledWith(1)
  })

  it('a single photo has no thumbnail strip', () => {
    const { container } = renderLayout(HeroSpotlight, mixed(1), HERO_SPOTLIGHT_DEFAULTS)
    expect(container.querySelector('button[aria-label^="Show "]')).toBeNull()
  })
})

describe('justified rows', () => {
  it('keeps story order and fills rows to the width; a short last row is not stretched', () => {
    const rows = justifiedRows([1, 1, 1, 1, 1, 1, 1], 900, 300)
    expect(rows.map((r) => r.indices)).toEqual([[0, 1, 2], [3, 4, 5], [6]])
    expect(rows.map((r) => r.spare)).toEqual([0, 0, 2])
  })

  it('gives a panorama its own row, and copes with nothing and with bad shapes', () => {
    expect(justifiedRows([5, 0.5], 300, 240).map((r) => r.indices)).toEqual([[0], [1]])
    expect(justifiedRows([], 900, 300)).toEqual([])
    expect(justifiedRows([Number.NaN, -1], 900, 300).map((r) => r.indices)).toEqual([[0, 1]])
  })
})

describe('mosaic quilt', () => {
  it('sizes each patch from the photo shape, a favourite largest', () => {
    const list = mixed(3).map((m, i) => ({ ...m, favourite: i === 2 }))
    expect(quiltTiles(list)).toEqual(['wide', 'tall', 'hero'])
  })
})

describe('flower bloom', () => {
  it('makes flowers of a centre and its petals, the last one with what is left', () => {
    expect(flowers(16, 6).map((f) => f.length)).toEqual([7, 7, 2])
    expect(flowers(0, 6)).toEqual([])
    expect(flowers(1, 6)).toEqual([[0]])
  })

  it('petals never overlap each other or the centre, and stay inside the flower', () => {
    for (let n = 1; n <= 6; n++) {
      const spots = [{ x: 50, y: 50 }, ...petalSpots(n)]
      expect(spots).toHaveLength(n + 1)
      for (const [i, a] of spots.entries()) {
        for (const axis of [a.x, a.y]) {
          expect(axis - 14).toBeGreaterThanOrEqual(0)
          expect(axis + 14).toBeLessThanOrEqual(100)
        }
        // every slot is a 28% square: apart on at least one axis
        for (const b of spots.slice(i + 1)) expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThanOrEqual(28)
      }
    }
  })
})

describe('wave ribbon', () => {
  it('swings between the two edges and back', () => {
    const wave = [0, 1, 2, 3, 4, 5, 6].map(waveAt)
    expect(Math.min(...wave)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...wave)).toBeLessThanOrEqual(1)
    expect(wave[0]).toBeCloseTo(wave[6]!)
    expect(new Set(wave.map((w) => w.toFixed(2))).size).toBeGreaterThan(2)
  })

  it('draws a ribbon between neighbours only', () => {
    const { container } = renderLayout(WaveRibbon, mixed(3), WAVE_RIBBON_DEFAULTS)
    expect(container.querySelectorAll('path')).toHaveLength(2)
    cleanup()
    const off = renderLayout(WaveRibbon, mixed(3), { ...WAVE_RIBBON_DEFAULTS, ribbon: false })
    expect(off.container.querySelectorAll('path')).toHaveLength(0)
  })
})

describe('diary pages', () => {
  it('puts perPage entries on a page, with the date, the caption and the note', () => {
    const list = mixed(5).map((m, i) => ({ ...m, note: i === 0 ? 'We walked home in the rain.' : null }))
    const { container } = renderLayout(DiaryPages, list, DIARY_PAGES_DEFAULTS)
    expect(container.querySelectorAll('[data-page]')).toHaveLength(3)
    expect(container.textContent).toContain('We walked home in the rain.')
    expect(container.textContent).toContain('Moment 5')
    expect(container.textContent).toContain('2021')
  })
})
