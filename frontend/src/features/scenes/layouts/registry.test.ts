// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { LAYOUT_KINDS, type SceneLayout } from './schema'
import type { ApiLayout } from '../../../types/api'
import {
  DEFAULT_LAYOUT_ID,
  REGISTERED_LAYOUT_IDS,
  SCENE_LAYOUTS,
  legacyLayoutFor,
  resolveLayout,
  resolveParams,
} from './registry'

const scene = (layout: string, params?: Record<string, unknown> | null, mobileFallback?: string | null): SceneLayout =>
  ({ id: `my-${layout}`, name: 'Mine', definition: { layout, params, mobileFallback } }) as SceneLayout

const world = (layout: string, sceneLayout?: SceneLayout | null) => ({ layout: layout as ApiLayout, sceneLayout })

describe('scene layout registry', () => {
  it('registers every one of the 31 layout kinds', () => {
    expect([...REGISTERED_LAYOUT_IDS].sort()).toEqual([...LAYOUT_KINDS].sort())
    expect(DEFAULT_LAYOUT_ID).toBe('gallery-wall')
  })

  it('maps the legacy enum onto the plan ids, both ways', () => {
    const pairs: [ApiLayout, string][] = [
      ['POLAROID_TABLE', 'polaroid-scatter'],
      ['FILM_STRIP', 'film-strip'],
      ['MEMORY_WALL', 'gallery-wall'],
      ['ENVELOPE', 'envelopes'],
      ['CONSTELLATION', 'constellation'],
      ['POSTCARDS', 'postcards'],
    ]
    for (const [legacy, id] of pairs) {
      expect(resolveLayout(world(legacy), false).id).toBe(id)
      expect(legacyLayoutFor(id)).toBe(legacy)
    }
    expect(legacyLayoutFor('masonry')).toBeNull()
    expect(legacyLayoutFor('orbit')).toBeNull()
    expect(legacyLayoutFor('not-a-layout')).toBeNull()
  })

  it('a legacy layout reuses the existing lazy component, so old chapters render exactly as before', async () => {
    const { LAYOUTS } = await import('../../../worlds/registry')
    expect(SCENE_LAYOUTS['film-strip']!.component).toBe(LAYOUTS.FILM_STRIP)
    expect(SCENE_LAYOUTS['gallery-wall']!.component).toBe(LAYOUTS.MEMORY_WALL)
  })

  it("the chapter's scene layout wins over the legacy enum", () => {
    const r = resolveLayout(world('POLAROID_TABLE', scene('masonry', { columns: 4 })), false)
    expect(r.id).toBe('masonry')
    expect(r.source).toBe('scene')
    expect(r.params.columns).toBe(4)
    expect(r.params.gap).toBe(16) // the default fills what the chapter did not set
  })

  it('an unregistered scene layout falls back to the legacy enum', () => {
    const r = resolveLayout(world('FILM_STRIP', scene('not-a-layout')), false)
    expect(r.id).toBe('film-strip')
    expect(r.source).toBe('legacy')
  })

  it('an unknown scene layout and an unknown legacy enum end on gallery-wall', () => {
    const r = resolveLayout(world('NOT_A_LAYOUT', scene('not-a-layout')), false)
    expect(r.id).toBe('gallery-wall')
    expect(r.source).toBe('default')
    expect(r.entry).toBe(SCENE_LAYOUTS['gallery-wall'])
  })

  it('no scene layout at all (null or absent) uses the legacy enum', () => {
    expect(resolveLayout(world('ENVELOPE', null), false).id).toBe('envelopes')
    expect(resolveLayout(world('ENVELOPE'), false).id).toBe('envelopes')
  })

  it('on a narrow or touch screen the definition names the fallback, which gets its own defaults', () => {
    const def = scene('gallery-wall', { gap: 40 }, 'masonry')
    expect(resolveLayout(world('MEMORY_WALL', def), false).id).toBe('gallery-wall')
    const narrow = resolveLayout(world('MEMORY_WALL', def), true)
    expect(narrow.id).toBe('masonry')
    expect(narrow.params).toEqual(SCENE_LAYOUTS.masonry!.defaults)
  })

  it('no fallback when the definition names none, or names one not registered yet', () => {
    expect(resolveLayout(world('MEMORY_WALL', scene('masonry', null, null)), true).id).toBe('masonry')
    expect(resolveLayout(world('MEMORY_WALL', scene('timeline', null, 'not-a-layout')), true).id).toBe('timeline')
  })

  it('the legacy enum never switches on mobile: a chapter without a scene layout looks the same everywhere', () => {
    expect(resolveLayout(world('MEMORY_WALL'), true).id).toBe('gallery-wall')
    expect(resolveLayout(world('CONSTELLATION'), true).id).toBe('constellation')
  })

  it('bad params fall back to the defaults, whole', () => {
    const masonry = SCENE_LAYOUTS.masonry!
    expect(resolveParams(masonry, { columns: 99 })).toEqual(masonry.defaults)
    expect(resolveParams(masonry, { columns: 'three' })).toEqual(masonry.defaults)
    expect(resolveParams(masonry, { 'Bad Key': 1 })).toEqual(masonry.defaults)
    expect(resolveParams(masonry, null)).toEqual(masonry.defaults)
    expect(resolveParams(masonry, { columns: 2 })).toEqual({ ...masonry.defaults, columns: 2 })
  })

  it('bad layout-specific params fall back too', () => {
    const kb = SCENE_LAYOUTS['ken-burns']!
    expect(resolveParams(kb, { zoom: 9 })).toEqual(kb.defaults)
    const stack = SCENE_LAYOUTS['card-stack']!
    expect(resolveParams(stack, { visible: 0 })).toEqual(stack.defaults)
    expect(resolveParams(stack, { visible: 2 }).visible).toBe(2)
  })

  it('the built-in fallbacks of batch 2: coverflow becomes the swipe rows, bento and scrapbook masonry', () => {
    expect(SCENE_LAYOUTS.coverflow!.mobileFallback).toBe('netflix-rows')
    expect(SCENE_LAYOUTS.bento!.mobileFallback).toBe('masonry')
    expect(SCENE_LAYOUTS.scrapbook!.mobileFallback).toBe('masonry')
    expect(resolveLayout(world('MEMORY_WALL', scene('coverflow', null, 'netflix-rows')), true).id).toBe('netflix-rows')
  })

  it('the built-in fallbacks of batch 3', () => {
    expect(SCENE_LAYOUTS['split-story']!.mobileFallback).toBe('timeline')
    expect(SCENE_LAYOUTS['heart-mosaic']!.mobileFallback).toBe('masonry')
    expect(SCENE_LAYOUTS['map-journey']!.mobileFallback).toBe('timeline')
    expect(SCENE_LAYOUTS.orbit!.mobileFallback).toBe('card-stack')
    expect(SCENE_LAYOUTS['parallax-scroll']!.mobileFallback).toBeNull()
  })

  it('the built-in fallbacks of the wallpapers batch: only the calendar names one', () => {
    expect(SCENE_LAYOUTS['photo-booth']!.mobileFallback).toBeNull()
    expect(SCENE_LAYOUTS.clothesline!.mobileFallback).toBeNull()
    expect(SCENE_LAYOUTS.calendar!.mobileFallback).toBe('timeline')
    expect(SCENE_LAYOUTS['filmstrip-reel']!.mobileFallback).toBeNull()
    for (const id of ['photo-booth', 'clothesline', 'calendar', 'filmstrip-reel']) expect(legacyLayoutFor(id)).toBeNull()
  })

  it('bad wallpapers-batch params fall back to the defaults', () => {
    const booth = SCENE_LAYOUTS['photo-booth']!
    expect(resolveParams(booth, { perStrip: 9 })).toEqual(booth.defaults)
    expect(resolveParams(booth, { perStrip: 3 }).perStrip).toBe(3)
    const line = SCENE_LAYOUTS.clothesline!
    expect(resolveParams(line, { swing: 20 })).toEqual(line.defaults)
    const calendar = SCENE_LAYOUTS.calendar!
    expect(resolveParams(calendar, { weekStart: 'friday' })).toEqual(calendar.defaults)
    expect(resolveParams(calendar, { weekStart: 'monday' }).weekStart).toBe('monday')
    const reel = SCENE_LAYOUTS['filmstrip-reel']!
    expect(resolveParams(reel, { sprockets: 'yes' })).toEqual(reel.defaults)
  })

  it('bad batch 3 params fall back to the defaults', () => {
    const orbit = SCENE_LAYOUTS.orbit!
    expect(resolveParams(orbit, { rings: 5 })).toEqual(orbit.defaults)
    expect(resolveParams(orbit, { speed: 1 }).speed).toBe(1)
    const split = SCENE_LAYOUTS['split-story']!
    expect(resolveParams(split, { imageSide: 'top' })).toEqual(split.defaults)
  })

  it('bad batch 2 params fall back to the defaults', () => {
    const letterbox = SCENE_LAYOUTS.letterbox!
    expect(resolveParams(letterbox, { intervalMs: 10 })).toEqual(letterbox.defaults)
    const coverflow = SCENE_LAYOUTS.coverflow!
    expect(resolveParams(coverflow, { angle: 120 })).toEqual(coverflow.defaults)
    expect(resolveParams(coverflow, { angle: 30 }).angle).toBe(30)
  })

  // it transforms all 31 layout chunks on first import: past vitest's 5s default when other files share the machine
  it('each lazy layout resolves to a module with a default component', { timeout: 30_000 }, async () => {
    for (const id of REGISTERED_LAYOUT_IDS) {
      const mod = (await SCENE_LAYOUTS[id]!.load()) as { default: unknown }
      expect(typeof mod.default, id).toBe('function')
    }
  })
})
