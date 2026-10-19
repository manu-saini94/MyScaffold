import type { AppDispatch } from '../../app/store'
import { experienceApi } from '../../services/experienceApi'
import { mediaSrcSet, mediaUrl } from '../../services/media'
import type { JourneyWorld } from './worlds.config'

/** `sizes` of the scene photos. The preloader asks for the same, so the browser picks (and caches) the same variant. */
export const SCENE_PHOTO_SIZES = '(min-width: 900px) 22vw, 42vw'

/** How many photos of the next world are decoded before a transition starts. */
export const PRELOAD_COUNT = 3

/** A slow network never holds a transition longer than this. */
export const PRELOAD_CAP_MS = 2500

export type Preload = (world: JourneyWorld) => Promise<void>

function decode(mediaId: string): Promise<void> {
  const img = new Image()
  img.decoding = 'async'
  img.sizes = SCENE_PHOTO_SIZES
  img.srcset = mediaSrcSet(mediaId)
  img.src = mediaUrl(mediaId, 'medium')
  // a broken photo still lets the journey go on (the scene shows its quiet fallback frame)
  return img.decode().catch(() => undefined)
}

function capped(work: Promise<void>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const cap = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, ms)
  })
  return Promise.race([work, cap]).finally(() => clearTimeout(timer))
}

/**
 * Loads the next world's data (the same RTK Query cache entry its scene reads) and decodes its first photos, so the
 * transition never reveals a blank frame. Intro scenes without a source, locked worlds and failures resolve at once.
 */
export function makePreload(dispatch: AppDispatch, capMs = PRELOAD_CAP_MS): Preload {
  return (world) => {
    const slug = world.source
    if (!slug) return Promise.resolve()
    const work = (async () => {
      const sub = dispatch(experienceApi.endpoints.getWorld.initiate(slug))
      try {
        const { data } = await sub
        if (!data || data.locked) return
        await Promise.all(data.moments.slice(0, PRELOAD_COUNT).map((m) => decode(m.media.mediaId)))
      } finally {
        sub.unsubscribe() // the scene subscribes on mount; the entry stays cached meanwhile (keepUnusedDataFor)
      }
    })()
    return capped(work.catch(() => undefined), capMs)
  }
}
