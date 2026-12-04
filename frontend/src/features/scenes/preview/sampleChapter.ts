/**
 * The sample chapter the admin previews draw (theme and layout editors, the chapter preview, the playground). Its
 * photos are the admin's own library (or a chapter's moments), read through the admin API only; the text is fixed
 * placeholder copy, so no private caption is ever shown outside its chapter.
 */
import type { Moment, OpenWorldDetail } from '../../../types/api'
import type { LayoutDefinition } from '../layouts/schema'

/** What a library photo or a chapter moment brings to a sample: an id, its size and its placeholder. */
export interface SamplePhoto {
  mediaId: string
  width: number | null
  height: number | null
  lqip: string | null
  dominantColor: string | null
  caption?: string | null
  takenAt?: string | null
  lat?: number | null
  lng?: number | null
}

export const SAMPLE_PHOTO_MAX = 12
const PLACES = ['Pune', 'Goa', 'Mumbai', 'Udaipur', 'Shimla', 'Kochi']
/** Spread over a year, so date-driven layouts (timeline, map journey) have something to order. */
const DAY_MS = 86_400_000
const FIRST_DAY = Date.UTC(2024, 0, 6)

export function sampleMoments(photos: readonly SamplePhoto[], max = SAMPLE_PHOTO_MAX): Moment[] {
  return photos.slice(0, max).map((p, i) => ({
    id: `sample-${i + 1}`,
    sortOrder: i + 1,
    caption: p.caption ?? `Moment ${i + 1}`,
    note: null,
    happenedOn: new Date(FIRST_DAY + i * 29 * DAY_MS).toISOString().slice(0, 10),
    place: PLACES[i % PLACES.length]!,
    favourite: i === 0,
    media: {
      mediaId: p.mediaId,
      mimeType: 'image/jpeg',
      width: p.width,
      height: p.height,
      lqip: p.lqip,
      dominantColor: p.dominantColor,
      takenAt: p.takenAt ?? null,
    },
    lat: p.lat ?? null,
    lng: p.lng ?? null,
  }))
}

export interface SampleChapterInput {
  title?: string
  tagline?: string | null
  photos: readonly SamplePhoto[]
  layout: LayoutDefinition | null
}

/** An open chapter in the viewer API's shape, so the real layout components draw it. */
export function sampleWorld({ title = 'Our sample chapter', tagline = 'A preview with your own photos', photos, layout }: SampleChapterInput): OpenWorldDetail {
  return {
    slug: 'sample-chapter',
    title,
    subtitle: null,
    tagline,
    layout: 'MEMORY_WALL',
    themeAccent: null,
    locked: false,
    introText: null,
    outroText: null,
    musicUrl: null,
    nextSlug: null,
    serverTime: new Date(FIRST_DAY).toISOString(),
    moments: sampleMoments(photos),
    letters: [],
    sceneTheme: null,
    sceneLayout: layout ? { id: 'preview', name: 'Preview', definition: layout } : null,
  }
}
