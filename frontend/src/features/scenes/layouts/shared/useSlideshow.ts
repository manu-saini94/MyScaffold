import { useCallback, useEffect, useRef, useState, type FocusEvent } from 'react'
import { mediaSrcSet, mediaUrl } from '../../../../services/media'
import type { Moment } from '../../../../types/api'

interface SlideshowOptions {
  moments: readonly Moment[]
  autoplay: boolean
  intervalMs: number
  reduced: boolean
  /** The shell covers the layout (the lightbox is open): nothing advances behind it. */
  paused: boolean
  /** The `sizes` the slide's photo uses, so the warmed image is the variant the browser will pick. */
  sizes: string
}

/** Warm one photo with the slide's own srcset and sizes, so the next crossfade never waits on the network. */
function warm(mediaId: string | undefined, sizes: string) {
  if (!mediaId || typeof Image === 'undefined') return
  const img = new Image()
  img.decoding = 'async'
  img.sizes = sizes
  img.srcset = mediaSrcSet(mediaId)
  img.src = mediaUrl(mediaId, 'medium')
}

/**
 * One photo at a time. With `autoplay` (and no reduced motion) it advances every `intervalMs`, and holds while the
 * pointer or the keyboard focus is on it, while the viewer paused it, and while the shell has `paused` it; it stops
 * on the last photo. The next photo is warmed, never more than one.
 *
 * Slides carry `data-slide={index}`: when the keyboard was on the slide that leaves, the focus moves to the one that
 * arrives (the leaving one unmounts once it has faded). `live` is the counter's aria-live: off while it plays by itself.
 */
export function useSlideshow({ moments, autoplay, intervalMs, reduced, paused, sizes }: SlideshowOptions) {
  const count = moments.length
  const last = count - 1
  const [index, setIndex] = useState(0)
  const [userPaused, setUserPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const rootRef = useRef<HTMLElement>(null)
  const refocus = useRef(false)
  const auto = autoplay && !reduced
  const playing = auto && !userPaused && !held && !paused

  useEffect(() => {
    warm(moments[index + 1]?.media.mediaId, sizes)
  }, [moments, index, sizes])

  useEffect(() => {
    if (!playing || index >= last) return
    const t = window.setTimeout(() => setIndex((i) => Math.min(last, i + 1)), intervalMs)
    return () => window.clearTimeout(t)
  }, [playing, index, last, intervalMs])

  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    rootRef.current?.querySelector<HTMLElement>(`[data-slide="${index}"]`)?.focus()
  }, [index])

  const go = useCallback(
    (i: number) => {
      const target = Math.min(Math.max(0, last), Math.max(0, i))
      // a step that changes nothing must not leave a refocus armed for a later (autoplay) change
      if (target === index) return
      const focused = document.activeElement
      refocus.current = !!focused?.hasAttribute('data-slide') && !!rootRef.current?.contains(focused)
      setIndex(target)
    },
    [index, last],
  )
  const togglePause = useCallback(() => setUserPaused((p) => !p), [])

  const holdProps = {
    onPointerEnter: () => setHeld(true),
    onPointerLeave: () => setHeld(false),
    onFocus: () => setHeld(true),
    onBlur: (e: FocusEvent<HTMLElement>) => {
      if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
      setHeld(false)
      refocus.current = false
    },
  }

  const live: 'off' | 'polite' = playing ? 'off' : 'polite'
  return { index, last, go, auto, playing, userPaused, togglePause, holdProps, rootRef, live }
}
