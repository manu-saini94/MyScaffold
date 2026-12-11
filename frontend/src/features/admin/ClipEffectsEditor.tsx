import { useState, type KeyboardEvent } from 'react'
import { useSetClipEffectsMutation } from '../../services/adminApi'
import { clipPosterUrl, clipVideoUrl } from '../../services/media'
import type { ClipEffects, ClipFilter, ClipTransition } from '../../types/api'
import { CLIP_FILTERS, CLIP_TRANSITIONS, FILTER_CSS, FILTER_LABELS, MIN_PLAYED_MS, PLAIN_EFFECTS, TRANSITION_LABELS, playedWindow } from '../world/reel'
import { entranceClass } from '../world/reelEntrance'
import type { AdminClip } from './types'
import { ProblemAlert } from './ui'
import styles from './Admin.module.scss'
import own from './ClipEffectsEditor.module.scss'

interface ClipEffectsEditorProps {
  worldId: string
  clip: AdminClip
  /** The video after this one, which the transition leads into. */
  next: AdminClip | undefined
  index: number
}

const seconds = (ms: number | null) => (ms === null ? '' : String(ms / 1000))

/** The typed trim as milliseconds, or null when it does not leave a second of the video. */
function readTrim(from: string, to: string, durationMs: number): Pick<ClipEffects, 'trimStartMs' | 'trimEndMs'> | null {
  const trimStartMs = from.trim() === '' ? 0 : Math.round(Number(from) * 1000)
  const trimEndMs = to.trim() === '' ? null : Math.round(Number(to) * 1000)
  if (!Number.isFinite(trimStartMs) || (trimEndMs !== null && !Number.isFinite(trimEndMs))) return null
  if (trimStartMs === 0 && trimEndMs === null) return { trimStartMs, trimEndMs }
  const end = trimEndMs ?? durationMs
  if (trimStartMs < 0 || end > durationMs || end - trimStartMs < MIN_PLAYED_MS) return null
  return { trimStartMs, trimEndMs }
}

/** The trimmed part on a muted loop with its filter, and the change into the next video on request. */
function Preview({ clip, effects, next }: { clip: AdminClip; effects: ClipEffects; next: AdminClip | undefined }) {
  /** Counts the replays of the transition; 0 shows this video alone. */
  const [replay, setReplay] = useState(0)
  const [shownFor, setShownFor] = useState(effects.transition)
  if (shownFor !== effects.transition) {
    setShownFor(effects.transition)
    setReplay((n) => n + 1)
  }
  const { start, end } = playedWindow({ effects })
  const restart = (video: HTMLVideoElement) => {
    video.currentTime = start
    void video.play()?.catch(() => {
      // autoplay refused: the admin can still read the first frame
    })
  }

  return (
    <div className={own.preview}>
      <div className={own.stage}>
        <video
          key={`${start}-${end}`}
          aria-label="Preview"
          src={clipVideoUrl(clip.id)}
          poster={clip.hasPoster ? clipPosterUrl(clip.id) : undefined}
          style={{ filter: FILTER_CSS[effects.filter] }}
          muted
          autoPlay
          playsInline
          onLoadedMetadata={(e) => {
            e.currentTarget.currentTime = start
          }}
          onTimeUpdate={(e) => {
            if (end !== null && e.currentTarget.currentTime >= end) restart(e.currentTarget)
          }}
          onEnded={(e) => restart(e.currentTarget)}
        />
        {replay > 0 && next?.hasPoster && (
          <img
            key={replay}
            className={entranceClass(effects.transition)}
            src={clipPosterUrl(next.id)}
            alt="The next video"
            style={{ filter: FILTER_CSS[(next.effects ?? PLAIN_EFFECTS).filter] }}
          />
        )}
      </div>
      {next?.hasPoster && (
        <div className={styles.row}>
          <button type="button" className={styles.btnGhost} onClick={() => setReplay((n) => n + 1)}>
            Show the change
          </button>
          {replay > 0 && (
            <button type="button" className={styles.btnGhost} onClick={() => setReplay(0)}>
              Back to this video
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** One video's filter, trim and transition, previewed as they are chosen and saved at once. */
export function ClipEffectsEditor({ worldId, clip, next, index }: ClipEffectsEditorProps) {
  const [effects, setEffects] = useState(clip.effects ?? PLAIN_EFFECTS)
  const [from, setFrom] = useState(effects.trimStartMs === 0 ? '' : seconds(effects.trimStartMs))
  const [to, setTo] = useState(seconds(effects.trimEndMs))
  const [save, saving] = useSetClipEffectsMutation()
  const trim = readTrim(from, to, clip.durationMs)

  const keep = (changed: ClipEffects) => {
    setEffects(changed)
    void save({ worldId, id: clip.id, effects: changed })
  }
  const keepTrim = () => {
    if (!trim || (trim.trimStartMs === effects.trimStartMs && trim.trimEndMs === effects.trimEndMs)) return
    keep({ ...effects, ...trim })
  }
  const onEnter = (e: KeyboardEvent) => {
    // Enter keeps the trim; it must not submit the chapter form
    if (e.key !== 'Enter') return
    e.preventDefault()
    keepTrim()
  }

  return (
    <div className={own.effects} role="group" aria-label={`Effects (video ${index + 1})`}>
      <Preview clip={clip} effects={effects} next={next} />
      <div className={own.choices}>
        <label className={styles.field}>
          Filter
          <select value={effects.filter} onChange={(e) => keep({ ...effects, filter: e.target.value as ClipFilter })}>
            {CLIP_FILTERS.map((id) => (
              <option key={id} value={id}>
                {FILTER_LABELS[id]}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          Into the next video
          <select value={effects.transition} onChange={(e) => keep({ ...effects, transition: e.target.value as ClipTransition })}>
            {CLIP_TRANSITIONS.map((id) => (
              <option key={id} value={id}>
                {TRANSITION_LABELS[id]}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          Start at (seconds)
          <input type="number" min={0} step={0.1} placeholder="0" value={from} onChange={(e) => setFrom(e.target.value)} onBlur={keepTrim} onKeyDown={onEnter} />
        </label>
        <label className={styles.field}>
          End at (seconds)
          <input type="number" min={0} step={0.1} placeholder="the end" value={to} onChange={(e) => setTo(e.target.value)} onBlur={keepTrim} onKeyDown={onEnter} />
        </label>
      </div>
      {!trim && (
        <p className={styles.fieldError} role="alert">
          Leave at least one second, ending no later than {(Math.floor(clip.durationMs / 100) / 10).toFixed(1)} s.
        </p>
      )}
      <ProblemAlert error={saving.error} />
    </div>
  )
}
