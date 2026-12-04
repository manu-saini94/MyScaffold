import { useEffect, useRef, useState } from 'react'
import { MUSIC_VOLUME, fadeTo } from '../../services/music'

const FADE_MS = 1400

/** Plays; `failed` is told when the file itself cannot play (a refused autoplay is not that: Play was pressed). */
function start(audio: HTMLAudioElement, failed: () => void) {
  audio.play()?.catch((error: unknown) => {
    if (error instanceof DOMException && error.name === 'NotSupportedError') failed()
  })
}

/**
 * One looping track per chapter (`url`, already validated). Nothing is created or played until `enabled` (set by
 * the visitor's Play press), so there is never audio before a gesture. A new URL crossfades: the old track fades
 * out and stops while the new one fades in; the same URL across chapters keeps playing. Returns true while the
 * current song failed to load (missing file, unsupported format), so the controls can say so.
 */
export function useStoryMusic({ url, enabled, playing, muted }: { url: string | null; enabled: boolean; playing: boolean; muted: boolean }): boolean {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const current = useRef<HTMLAudioElement | null>(null)
  const currentUrl = useRef<string | null>(null)
  const playingRef = useRef(playing)
  const mutedRef = useRef(muted)

  useEffect(() => {
    playingRef.current = playing
    const audio = current.current
    if (!audio) return
    if (playing) start(audio, () => setFailedUrl(currentUrl.current))
    else audio.pause()
  }, [playing])

  useEffect(() => {
    mutedRef.current = muted
    if (current.current) current.current.muted = muted
  }, [muted])

  useEffect(() => {
    if (!enabled || !url) return
    const audio = new Audio(url)
    audio.loop = true
    audio.volume = 0
    audio.muted = mutedRef.current
    current.current = audio
    currentUrl.current = url
    const failed = () => {
      if (current.current === audio) setFailedUrl(url)
    }
    // a new element for a song that failed before is a new try: forget the old failure once it starts loading
    const retry = () => {
      if (current.current === audio) setFailedUrl(null)
    }
    audio.addEventListener('error', failed)
    audio.addEventListener('loadstart', retry)
    if (playingRef.current) start(audio, failed)
    const cancelIn = fadeTo(audio, MUSIC_VOLUME, FADE_MS)
    return () => {
      cancelIn()
      audio.removeEventListener('error', failed)
      audio.removeEventListener('loadstart', retry)
      if (current.current === audio) current.current = null
      fadeTo(audio, 0, FADE_MS, () => audio.pause())
    }
  }, [url, enabled])

  return url !== null && failedUrl === url
}
