import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { MUSIC_VOLUME, safeMusicUrl } from '../../services/music'
import { claimMusic, releaseMusic, syncMusicVisibility } from './worldMusic'

/**
 * Music for the world on screen. `musicUrl` undefined means "not known yet" (loading, error) and leaves the current
 * track alone; null (or an unsafe URL) means silence, e.g. a locked world. Reduced motion skips the volume ramps only.
 * `volume` and `loop` are a chapter theme's (features/scenes/theme/audio.ts); a world's own song uses the defaults.
 */
export function useWorldMusic(musicUrl: string | null | undefined, volume = MUSIC_VOLUME, loop = true): void {
  const [who] = useState(() => Symbol('world'))
  const reduced = useReducedMotion()
  const reducedRef = useRef(reduced)
  const url = musicUrl === undefined ? undefined : safeMusicUrl(musicUrl)

  useEffect(() => {
    reducedRef.current = reduced
  }, [reduced])

  useEffect(() => {
    if (url !== undefined) claimMusic(who, url, reducedRef.current, volume, loop)
  }, [who, url, volume, loop])

  useEffect(() => {
    document.addEventListener('visibilitychange', syncMusicVisibility)
    return () => {
      document.removeEventListener('visibilitychange', syncMusicVisibility)
      releaseMusic(who, reducedRef.current)
    }
  }, [who])
}
