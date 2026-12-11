import type { AppDispatch } from '../../app/store'
import { experienceApi } from '../../services/experienceApi'
import { preloadSceneLayout } from '../scenes/layouts/registry'
import { isNarrowViewport } from '../scenes/layouts/useNarrowViewport'
import { whenAborted, type SceneInfo, type SceneLoad } from '../scenes/stage'
import { chapterLook } from '../scenes/wallpapers/chapterTheme'
import { rememberVideoTones } from '../scenes/wallpapers/videos'
import { capped, decodePhoto, PRELOAD_CAP_MS } from '../worlds/preloadImages'

/** How many photos of the next chapter are decoded before its transition starts (docs/our-world-plan.md, Part D). */
export const CHAPTER_PRELOAD_COUNT = 5

/**
 * The chapter stage's preload (the Phase 1 helper, for chapters): the chapter's data (the same RTK Query cache entry
 * its view reads), its layout chunk, and its first photos decoded, so the transition never reveals a blank frame. A
 * slow network never holds the stage past `capMs`; a chapter that does not load resolves null (the stage crossfades).
 */
export function makeChapterPreload(dispatch: AppDispatch, capMs = PRELOAD_CAP_MS): SceneLoad {
  return async (slug, signal, role = 'next') => {
    if (signal.aborted) return null
    const deadline = performance.now() + capMs
    const sub = dispatch(experienceApi.endpoints.getWorld.initiate(slug))
    // a superseded preload stops its request (a request already answered is not affected). The chapter on screen
    // shares its request with its mounted view, so that one is only unsubscribed (finally), never aborted.
    const stop = () => {
      if (role === 'next') sub.abort()
    }
    signal.addEventListener('abort', stop, { once: true })
    try {
      const data = await Promise.race([capped(sub.then((result) => result.data), capMs, undefined), whenAborted(signal)])
      if (!data || signal.aborted) return null
      // outside rendering, so keeping the chapter's video tones here updates no component mid-render
      if (!data.locked) rememberVideoTones(data.videos)
      const info: SceneInfo = {
        title: data.title,
        // the look the chapter will wear (its wallpaper in place), so the stage morphs toward the right colours
        theme: chapterLook(data.sceneTheme, data.wallpaper, data.frame, data.locked ? null : data.videoParticles).theme,
        transitionIn: data.transitionIn ?? null,
        transitionMs: data.transitionMs ?? null,
        transitionEasing: data.transitionEasing ?? null,
      }
      if (!data.locked) {
        preloadSceneLayout(data, isNarrowViewport())
        const photos = data.moments.slice(0, CHAPTER_PRELOAD_COUNT).map((m) => decodePhoto(m.media.mediaId))
        await Promise.race([capped(Promise.all(photos), Math.max(0, deadline - performance.now()), []), whenAborted(signal)])
      }
      return signal.aborted ? null : info
    } catch {
      return null
    } finally {
      signal.removeEventListener('abort', stop)
      sub.unsubscribe() // the chapter view subscribes on mount; the entry stays cached meanwhile (keepUnusedDataFor)
    }
  }
}
