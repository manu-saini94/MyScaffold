import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { clipPosterUrl, clipVideoUrl } from '../../services/media'
import type { ClipRef, ClipTransition } from '../../types/api'
import { FILTER_CSS, PLAIN_EFFECTS, playedWindow } from './reel'
import { entranceClass } from './reelEntrance'
import { holdMusic } from './worldMusic'
import styles from './VideoPlayer.module.scss'

interface VideoPlayerProps {
  clips: readonly ClipRef[]
  /** The video to start with. */
  index: number
  onClose: () => void
  /** Called for each video shown, the first included. */
  onView?: (index: number) => void
}

/**
 * The one player of a video chapter: full screen, native controls, previous and next, and on to the next video when
 * one ends. It is a modal dialog, so it sits above the chapter's own layers; the chapter's music waits while a video
 * with sound is up. Each video plays with its filter and trim; going forward by one uses the transition of the video
 * being left.
 */
export function VideoPlayer({ clips, index, onClose, onView }: VideoPlayerProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [current, setCurrent] = useState(index)
  const [entrance, setEntrance] = useState<ClipTransition>('CUT')
  const clip = clips[current]
  const audible = clip?.hasAudio ?? false

  useEffect(() => {
    const el = dialog.current
    const before = document.activeElement
    if (el && !el.open) {
      // jsdom has no showModal
      if (typeof el.showModal === 'function') el.showModal()
      else el.setAttribute('open', '')
    }
    return () => {
      if (before instanceof HTMLElement) before.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    onView?.(current)
  }, [current, onView])

  useEffect(() => (audible ? holdMusic() : undefined), [audible])

  if (!clip) return null

  const show = (next: number) => {
    if (next < 0 || next >= clips.length || next === current) return
    setEntrance(next === current + 1 ? (clip.effects ?? PLAIN_EFFECTS).transition : 'CUT')
    setCurrent(next)
  }

  const { start, end } = playedWindow(clip)
  const effects = clip.effects ?? PLAIN_EFFECTS

  /** Play always starts inside the trimmed part. */
  const keepInside = (video: HTMLVideoElement) => {
    // a little slack: browsers seek to the nearest frame
    if (video.currentTime < start - 0.25 || (end !== null && video.currentTime >= end)) video.currentTime = start
  }

  const onTimeUpdate = (video: HTMLVideoElement) => {
    if (end === null || video.currentTime < end) return
    if (current < clips.length - 1) show(current + 1)
    else if (!video.paused) video.pause()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    }
    // on the video itself the arrows seek
    if (e.target instanceof HTMLVideoElement) return
    if (e.key === 'ArrowLeft') show(current - 1)
    if (e.key === 'ArrowRight') show(current + 1)
  }

  const name = clip.caption ?? `Video ${current + 1}`

  return (
    <dialog
      ref={dialog}
      className={styles.player}
      aria-modal="true"
      aria-label={name}
      onKeyDown={onKeyDown}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className={styles.bar}>
        <span className={styles.count}>
          {current + 1} of {clips.length}
        </span>
        <button type="button" className={styles.control} onClick={onClose}>
          Close
        </button>
      </div>
      <video
        key={clip.id}
        className={[styles.video, entranceClass(entrance)].filter(Boolean).join(' ')}
        style={{ filter: FILTER_CSS[effects.filter] }}
        src={clipVideoUrl(clip.id)}
        poster={clip.hasPoster ? clipPosterUrl(clip.id) : undefined}
        controls
        autoPlay
        playsInline
        preload="auto"
        onLoadedMetadata={(e) => keepInside(e.currentTarget)}
        onPlay={(e) => keepInside(e.currentTarget)}
        onTimeUpdate={(e) => onTimeUpdate(e.currentTarget)}
        onEnded={() => show(current + 1)}
      />
      {clip.caption && <p className={styles.caption}>{clip.caption}</p>}
      {clips.length > 1 && (
        <div className={styles.steps}>
          <button type="button" className={styles.control} disabled={current === 0} onClick={() => show(current - 1)}>
            Previous
          </button>
          <button type="button" className={styles.control} disabled={current === clips.length - 1} onClick={() => show(current + 1)}>
            Next
          </button>
        </div>
      )}
    </dialog>
  )
}
