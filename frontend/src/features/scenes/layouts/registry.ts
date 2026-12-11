/**
 * The scene layout registry (docs/our-world-plan.md, Part C): one entry per layout the viewer can draw, keyed by the
 * layout kind a definition names. Each has its lazy component, its params schema and defaults (the built-in's own,
 * pinned by builtinParams.test.ts), its default mobile fallback, and the legacy `world.layout` it replaces, if any.
 *
 * A chapter resolves in this order: its scene layout when registered, else the legacy enum, else gallery-wall.
 */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { z } from 'zod'
import type { ApiLayout, OpenWorldDetail } from '../../../types/api'
import { LAYOUT_LOADERS, LAYOUTS } from '../../../worlds/registry'
import type { WorldLayoutProps } from '../../../worlds/types'
import { bentoParams, BENTO_DEFAULTS } from './bento/params'
import { calendarParams, CALENDAR_DEFAULTS } from './calendar/params'
import { cardStackParams, CARD_STACK_DEFAULTS } from './card-stack/params'
import { clotheslineParams, CLOTHESLINE_DEFAULTS } from './clothesline/params'
import { coverflowParams, COVERFLOW_DEFAULTS } from './coverflow/params'
import { diaryPagesParams, DIARY_PAGES_DEFAULTS } from './diary-pages/params'
import { filmstripReelParams, FILMSTRIP_REEL_DEFAULTS } from './filmstrip-reel/params'
import { flowerBloomParams, FLOWER_BLOOM_DEFAULTS } from './flower-bloom/params'
import { heartMosaicParams, HEART_MOSAIC_DEFAULTS } from './heart-mosaic/params'
import { heroSpotlightParams, HERO_SPOTLIGHT_DEFAULTS } from './hero-spotlight/params'
import { justifiedRowsParams, JUSTIFIED_ROWS_DEFAULTS } from './justified-rows/params'
import { kenBurnsParams, KEN_BURNS_DEFAULTS } from './ken-burns/params'
import { letterboxParams, LETTERBOX_DEFAULTS } from './letterbox/params'
import { magazineParams, MAGAZINE_DEFAULTS } from './magazine/params'
import { mapJourneyParams, MAP_JOURNEY_DEFAULTS } from './map-journey/params'
import { masonryParams, MASONRY_DEFAULTS } from './masonry/params'
import { mosaicQuiltParams, MOSAIC_QUILT_DEFAULTS } from './mosaic-quilt/params'
import { netflixRowsParams, NETFLIX_ROWS_DEFAULTS } from './netflix-rows/params'
import { orbitParams, ORBIT_DEFAULTS } from './orbit/params'
import { parallaxScrollParams, PARALLAX_SCROLL_DEFAULTS } from './parallax-scroll/params'
import { photoBoothParams, PHOTO_BOOTH_DEFAULTS } from './photo-booth/params'
import {
  CONSTELLATION_DEFAULTS,
  constellationParams,
  ENVELOPES_DEFAULTS,
  envelopesParams,
  FILM_STRIP_DEFAULTS,
  filmStripParams,
  GALLERY_WALL_DEFAULTS,
  galleryWallParams,
  POLAROID_SCATTER_DEFAULTS,
  polaroidScatterParams,
  POSTCARDS_DEFAULTS,
  postcardsParams,
} from './params'
import type { LayoutKind, LayoutParams, SceneLayout } from './schema'
import { scrapbookParams, SCRAPBOOK_DEFAULTS } from './scrapbook/params'
import { splitStoryParams, SPLIT_STORY_DEFAULTS } from './split-story/params'
import { timelineParams, TIMELINE_DEFAULTS } from './timeline/params'
import { waveRibbonParams, WAVE_RIBBON_DEFAULTS } from './wave-ribbon/params'

/**
 * What a scene layout gets: the world shell's props plus its validated params, defaults filled in, and `paused`: true
 * while the shell covers the layout (the lightbox is open), so nothing autoplays behind it.
 */
export interface SceneLayoutProps<P = LayoutParams> extends WorldLayoutProps {
  params: P
  paused?: boolean
}

type LayoutComponent = LazyExoticComponent<ComponentType<SceneLayoutProps>>

export interface LayoutEntry {
  id: LayoutKind
  component: LayoutComponent
  /** Loads the component's chunk (warming the next chapter, tests). */
  load: () => Promise<unknown>
  paramsSchema: z.ZodType<LayoutParams>
  defaults: LayoutParams
  /** The layout used instead on a narrow or touch screen, as the built-in names it; null for none. */
  mobileFallback: LayoutKind | null
  /** The `world.layout` value this layout draws for, for chapters that predate scene layouts. */
  legacy: ApiLayout | null
}

/** A legacy layout: the existing lazy component, unchanged (it ignores params). */
function legacyEntry(id: LayoutKind, legacy: ApiLayout, paramsSchema: z.ZodType, defaults: object, mobileFallback: LayoutKind | null): LayoutEntry {
  return {
    id,
    component: LAYOUTS[legacy] as LayoutComponent,
    load: LAYOUT_LOADERS[legacy],
    paramsSchema: paramsSchema as z.ZodType<LayoutParams>,
    defaults: defaults as LayoutParams,
    mobileFallback,
    legacy,
  }
}

/** A scene layout with its own folder and chunk; `P` ties its schema, defaults and component together. */
function sceneEntry<P extends object>(
  id: LayoutKind,
  load: () => Promise<{ default: ComponentType<SceneLayoutProps<P>> }>,
  paramsSchema: z.ZodType,
  defaults: P,
  mobileFallback: LayoutKind | null = null,
): LayoutEntry {
  return {
    id,
    component: lazy(load) as unknown as LayoutComponent,
    load,
    paramsSchema: paramsSchema as z.ZodType<LayoutParams>,
    defaults: defaults as LayoutParams,
    mobileFallback,
    legacy: null,
  }
}

const ENTRIES: readonly LayoutEntry[] = [
  legacyEntry('polaroid-scatter', 'POLAROID_TABLE', polaroidScatterParams, POLAROID_SCATTER_DEFAULTS, null),
  legacyEntry('film-strip', 'FILM_STRIP', filmStripParams, FILM_STRIP_DEFAULTS, null),
  legacyEntry('gallery-wall', 'MEMORY_WALL', galleryWallParams, GALLERY_WALL_DEFAULTS, 'masonry'),
  legacyEntry('envelopes', 'ENVELOPE', envelopesParams, ENVELOPES_DEFAULTS, null),
  legacyEntry('constellation', 'CONSTELLATION', constellationParams, CONSTELLATION_DEFAULTS, 'timeline'),
  legacyEntry('postcards', 'POSTCARDS', postcardsParams, POSTCARDS_DEFAULTS, null),
  sceneEntry('netflix-rows', () => import('./netflix-rows/index'), netflixRowsParams, NETFLIX_ROWS_DEFAULTS),
  sceneEntry('masonry', () => import('./masonry/index'), masonryParams, MASONRY_DEFAULTS),
  sceneEntry('timeline', () => import('./timeline/index'), timelineParams, TIMELINE_DEFAULTS),
  sceneEntry('ken-burns', () => import('./ken-burns/index'), kenBurnsParams, KEN_BURNS_DEFAULTS),
  sceneEntry('card-stack', () => import('./card-stack/index'), cardStackParams, CARD_STACK_DEFAULTS),
  sceneEntry('bento', () => import('./bento/index'), bentoParams, BENTO_DEFAULTS, 'masonry'),
  sceneEntry('magazine', () => import('./magazine/index'), magazineParams, MAGAZINE_DEFAULTS),
  sceneEntry('scrapbook', () => import('./scrapbook/index'), scrapbookParams, SCRAPBOOK_DEFAULTS, 'masonry'),
  sceneEntry('coverflow', () => import('./coverflow/index'), coverflowParams, COVERFLOW_DEFAULTS, 'netflix-rows'),
  sceneEntry('letterbox', () => import('./letterbox/index'), letterboxParams, LETTERBOX_DEFAULTS),
  sceneEntry('split-story', () => import('./split-story/index'), splitStoryParams, SPLIT_STORY_DEFAULTS, 'timeline'),
  sceneEntry('parallax-scroll', () => import('./parallax-scroll/index'), parallaxScrollParams, PARALLAX_SCROLL_DEFAULTS),
  sceneEntry('heart-mosaic', () => import('./heart-mosaic/index'), heartMosaicParams, HEART_MOSAIC_DEFAULTS, 'masonry'),
  sceneEntry('map-journey', () => import('./map-journey/index'), mapJourneyParams, MAP_JOURNEY_DEFAULTS, 'timeline'),
  sceneEntry('orbit', () => import('./orbit/index'), orbitParams, ORBIT_DEFAULTS, 'card-stack'),
  sceneEntry('photo-booth', () => import('./photo-booth/index'), photoBoothParams, PHOTO_BOOTH_DEFAULTS),
  sceneEntry('clothesline', () => import('./clothesline/index'), clotheslineParams, CLOTHESLINE_DEFAULTS),
  sceneEntry('calendar', () => import('./calendar/index'), calendarParams, CALENDAR_DEFAULTS, 'timeline'),
  sceneEntry('filmstrip-reel', () => import('./filmstrip-reel/index'), filmstripReelParams, FILMSTRIP_REEL_DEFAULTS),
  sceneEntry('hero-spotlight', () => import('./hero-spotlight/index'), heroSpotlightParams, HERO_SPOTLIGHT_DEFAULTS),
  sceneEntry('justified-rows', () => import('./justified-rows/index'), justifiedRowsParams, JUSTIFIED_ROWS_DEFAULTS),
  sceneEntry('mosaic-quilt', () => import('./mosaic-quilt/index'), mosaicQuiltParams, MOSAIC_QUILT_DEFAULTS),
  sceneEntry('flower-bloom', () => import('./flower-bloom/index'), flowerBloomParams, FLOWER_BLOOM_DEFAULTS),
  sceneEntry('wave-ribbon', () => import('./wave-ribbon/index'), waveRibbonParams, WAVE_RIBBON_DEFAULTS),
  sceneEntry('diary-pages', () => import('./diary-pages/index'), diaryPagesParams, DIARY_PAGES_DEFAULTS),
]

export const SCENE_LAYOUTS: Readonly<Partial<Record<LayoutKind, LayoutEntry>>> = Object.fromEntries(ENTRIES.map((e) => [e.id, e]))

export const REGISTERED_LAYOUT_IDS: readonly LayoutKind[] = ENTRIES.map((e) => e.id)

export const DEFAULT_LAYOUT_ID: LayoutKind = 'gallery-wall'

const BY_LEGACY = new Map(ENTRIES.flatMap((e) => (e.legacy ? [[e.legacy, e] as const] : [])))

const entryFor = (id: string | null | undefined): LayoutEntry | undefined =>
  id && Object.hasOwn(SCENE_LAYOUTS, id) ? SCENE_LAYOUTS[id as LayoutKind] : undefined

/** The legacy `world.layout` a layout kind draws for, or null when it has none. */
export function legacyLayoutFor(id: string): ApiLayout | null {
  return entryFor(id)?.legacy ?? null
}

/** `raw` checked by the layout's schema and laid over its defaults; anything invalid gives the defaults, whole. */
export function resolveParams(entry: LayoutEntry, raw: unknown): LayoutParams {
  if (raw === null || raw === undefined) return { ...entry.defaults }
  const parsed = entry.paramsSchema.safeParse(raw)
  return parsed.success ? { ...entry.defaults, ...parsed.data } : { ...entry.defaults }
}

export interface ResolvedLayout {
  id: LayoutKind
  entry: LayoutEntry
  params: LayoutParams
  /** Which rule chose it: the chapter's scene layout, the legacy enum, or the default. */
  source: 'scene' | 'legacy' | 'default'
}

type ResolvableWorld = Pick<OpenWorldDetail, 'layout'> & { sceneLayout?: SceneLayout | null }

/**
 * The layout a chapter draws. The scene layout's mobile fallback applies on a `narrow` screen when the definition
 * names a registered one; the fallback gets its own defaults (the params were written for the primary layout).
 * Chapters on the legacy enum never switch, so they look exactly as they did before scene layouts.
 */
export function resolveLayout(world: ResolvableWorld, narrow: boolean): ResolvedLayout {
  const definition = world.sceneLayout?.definition
  const primary = entryFor(definition?.layout)
  if (definition && primary) {
    const fallback = narrow ? entryFor(definition.mobileFallback) : undefined
    if (fallback) return { id: fallback.id, entry: fallback, params: resolveParams(fallback, null), source: 'scene' }
    return { id: primary.id, entry: primary, params: resolveParams(primary, definition.params), source: 'scene' }
  }
  const legacy = BY_LEGACY.get(world.layout)
  if (legacy) return { id: legacy.id, entry: legacy, params: resolveParams(legacy, null), source: 'legacy' }
  const fallback = SCENE_LAYOUTS[DEFAULT_LAYOUT_ID]!
  return { id: fallback.id, entry: fallback, params: resolveParams(fallback, null), source: 'default' }
}

/** Warm the chunk of the layout a chapter will draw; failures are ignored here (the lazy component surfaces them). */
export function preloadSceneLayout(world: ResolvableWorld, narrow: boolean): void {
  void resolveLayout(world, narrow).entry.load().catch(() => undefined)
}
