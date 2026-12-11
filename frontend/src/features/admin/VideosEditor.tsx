import { useEffect, useRef, useState } from 'react'
import { useAppDispatch } from '../../app/hooks'
import {
  adminApi,
  useClipCapabilitiesQuery,
  useDeleteClipMutation,
  useListClipsQuery,
  useReorderClipsMutation,
  useSetClipCaptionMutation,
  useSetClipPosterMutation,
} from '../../services/adminApi'
import { clipPosterUrl, clipVideoUrl } from '../../services/media'
import { VideoPlayer } from '../world/VideoPlayer'
import { ClipEffectsEditor } from './ClipEffectsEditor'
import { move } from './momentsModel'
import { capturePoster } from './posterCapture'
import type { AdminClip } from './types'
import { ConfirmButton, ProblemAlert } from './ui'
import { uploadClip, type VideoUpload } from './videoUpload'
import styles from './Admin.module.scss'
import own from './ChapterEditor.module.scss'

const CONVERT_POLL_MS = 2000
const CAPTION_MAX = 200

const minutes = (ms: number) => {
  const seconds = Math.round(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

interface Sending {
  name: string
  /** 1-based place in the files chosen together. */
  place: number
  of: number
  percent: number
}

/** Sends the chosen files one after another (the server takes one at a time). */
function useClipUploads(worldId: string, onBusy?: (busy: boolean) => void) {
  const dispatch = useAppDispatch()
  const { data: capabilities } = useClipCapabilitiesQuery()
  const [setPoster] = useSetClipPosterMutation()
  const [sending, setSending] = useState<Sending | null>(null)
  const [failures, setFailures] = useState<string[]>([])
  const current = useRef<VideoUpload<AdminClip> | null>(null)
  const stopped = useRef(false)

  const busy = sending !== null
  useEffect(() => {
    onBusy?.(busy)
  }, [busy, onBusy])

  useEffect(() => {
    stopped.current = false
    return () => {
      stopped.current = true
      current.current?.abort()
      onBusy?.(false)
    }
  }, [onBusy])

  /** Without a converter the server makes no poster, so this browser draws one. */
  const drawPoster = async (clip: AdminClip) => {
    const { poster } = await capturePoster(clip.id, clipVideoUrl(clip.id))
    await setPoster({ worldId, id: clip.id, poster }).unwrap()
  }

  const upload = async (files: File[]) => {
    if (!capabilities) return
    setFailures([])
    for (const [index, file] of files.entries()) {
      if (stopped.current) return
      const progress = { name: file.name, place: index + 1, of: files.length }
      setSending({ ...progress, percent: 0 })
      current.current = uploadClip(worldId, file, capabilities.maxBytes, (sent, total) =>
        setSending({ ...progress, percent: total > 0 ? Math.round((sent / total) * 100) : 0 }),
      )
      try {
        const clip = await current.current.done
        dispatch(adminApi.util.invalidateTags([{ type: 'AdminClips', id: worldId }, 'AdminWorlds', 'Experience', 'World']))
        if (clip.status === 'READY' && !clip.hasPoster) {
          await drawPoster(clip).catch(() => setFailures((f) => [...f, `${file.name}: added, but its picture could not be made.`]))
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'The upload did not go through.'
        setFailures((f) => [...f, `${file.name}: ${message}`])
      }
    }
    current.current = null
    setSending(null)
  }

  return { capabilities, sending, failures, upload, cancel: () => current.current?.abort() }
}

function statusText(clip: AdminClip): string {
  if (clip.status === 'PROCESSING') return 'Converting… you can leave this page.'
  if (clip.status === 'FAILED') return clip.failure ?? 'The video could not be converted.'
  return `${minutes(clip.durationMs)}${clip.hasAudio ? '' : ', no sound'}`
}

interface RowProps {
  worldId: string
  clip: AdminClip
  next: AdminClip | undefined
  index: number
  count: number
  busy: boolean
  onMove: (to: number) => void
}

function ClipRow({ worldId, clip, next, index, count, busy, onMove }: RowProps) {
  const [caption, setCaption] = useState(clip.caption ?? '')
  const [open, setOpen] = useState(false)
  const [saveCaption, saving] = useSetClipCaptionMutation()
  const [remove, removal] = useDeleteClipMutation()
  const label = (text: string) => `${text} (video ${index + 1})`
  const keep = () => {
    if (caption.trim() !== (clip.caption ?? '')) void saveCaption({ worldId, id: clip.id, caption: caption.trim() })
  }

  return (
    <li className={own.moment}>
      <div className={own.momentLine}>
        {clip.hasPoster ? (
          <img className={own.photo} src={clipPosterUrl(clip.id)} alt="" width={56} height={56} loading="lazy" />
        ) : (
          <span className={own.photo} aria-hidden="true" />
        )}
        <div className={`${styles.field} ${own.captionCell}`}>
          <label>
            <span className={styles.visuallyHidden}>Caption (video {index + 1})</span>
            <input
              type="text"
              className={own.caption}
              placeholder="Caption"
              maxLength={CAPTION_MAX}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              onBlur={keep}
              onKeyDown={(e) => {
                // Enter keeps the caption; it must not submit the chapter form
                if (e.key !== 'Enter') return
                e.preventDefault()
                keep()
              }}
            />
          </label>
          <span className={clip.status === 'FAILED' ? styles.fieldError : styles.muted}>{statusText(clip)}</span>
        </div>
        <div className={own.momentTools}>
          <button type="button" className={`${styles.btnGhost} ${own.iconButton}`} aria-label={label('Move up')} title="Move up" disabled={index === 0 || busy} onClick={() => onMove(index - 1)}>
            ↑
          </button>
          <button type="button" className={`${styles.btnGhost} ${own.iconButton}`} aria-label={label('Move down')} title="Move down" disabled={index === count - 1 || busy} onClick={() => onMove(index + 1)}>
            ↓
          </button>
          {clip.status === 'READY' && (
            <button type="button" className={styles.btnGhost} aria-label={label('Effects')} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              Effects
            </button>
          )}
          <ConfirmButton label="Delete" confirmLabel={label('Yes, delete')} busy={removal.isLoading} onConfirm={() => void remove({ worldId, id: clip.id })} />
        </div>
      </div>
      {open && <ClipEffectsEditor worldId={worldId} clip={clip} next={next} index={index} />}
      <ProblemAlert error={saving.error ?? removal.error} />
    </li>
  )
}

/**
 * A video chapter's videos: upload, caption, order, delete. Each change is saved at once (a video is not part of the
 * chapter's draft). `onBusy` says when an upload is running, so leaving the chapter can be questioned.
 */
export function VideosEditor({ worldId, onBusy }: { worldId: string; onBusy?: (busy: boolean) => void }) {
  const cached = adminApi.endpoints.listClips.useQueryState(worldId).data
  const converting = cached?.some((c) => c.status === 'PROCESSING') ?? false
  const { data: clips, error } = useListClipsQuery(worldId, { pollingInterval: converting ? CONVERT_POLL_MS : 0 })
  const [reorder, reordering] = useReorderClipsMutation()
  const { capabilities, sending, failures, upload, cancel } = useClipUploads(worldId, onBusy)

  const [playing, setPlaying] = useState(false)

  if (!clips) return error ? <ProblemAlert error={error} /> : <p className={styles.muted}>Loading videos...</p>

  const ready = clips.filter((c) => c.status === 'READY')
  const shift = (from: number, to: number) => void reorder({ worldId, orderedIds: move(clips, from, to).map((c) => c.id) })

  return (
    <div className={own.moments}>
      <h3>Videos ({clips.length})</h3>
      {capabilities && (
        <p className={styles.muted}>
          Up to {Math.round(capabilities.maxSeconds / 60)} minutes and {Math.round(capabilities.maxBytes / (1024 * 1024))} MB each.{' '}
          {capabilities.conversion
            ? 'MP4, MOV, MKV, WebM or AVI; the server converts each one to 720p.'
            : 'This server has no video converter (ffmpeg), so only H.264 MP4 files can be added.'}
        </p>
      )}
      <div className={styles.row}>
        <label className={styles.fileButton}>
          Add videos
          <input
            className={styles.visuallyHidden}
            type="file"
            multiple
            accept="video/*,.mp4,.mov,.mkv,.webm,.avi"
            disabled={!capabilities || sending !== null}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])]
              e.target.value = ''
              if (files.length > 0) void upload(files)
            }}
          />
        </label>
      </div>
      {sending && (
        <div className={styles.row} role="status">
          <span>
            Uploading {sending.name} ({sending.place} of {sending.of}): {sending.percent}%
          </span>
          <progress max={100} value={sending.percent} aria-label="Upload progress" />
          <button type="button" className={styles.btnGhost} onClick={cancel}>
            Cancel this upload
          </button>
        </div>
      )}
      {failures.length > 0 && (
        <ul role="alert" className={styles.alert}>
          {failures.map((failure) => (
            <li key={failure}>{failure}</li>
          ))}
        </ul>
      )}
      <ProblemAlert error={error ?? reordering.error} />
      {ready.length > 0 && (
        <div className={styles.row}>
          <button type="button" className={styles.btnGhost} onClick={() => setPlaying(true)}>
            Play the reel
          </button>
        </div>
      )}
      {playing && ready.length > 0 && <VideoPlayer clips={ready} index={0} onClose={() => setPlaying(false)} />}
      {clips.length === 0 ? (
        <p className={styles.muted}>No videos yet.</p>
      ) : (
        <ol className={styles.moments} aria-label="Videos in display order">
          {clips.map((clip, index) => (
            <ClipRow key={clip.id} worldId={worldId} clip={clip} next={ready[ready.indexOf(clip) + 1]} index={index} count={clips.length} busy={reordering.isLoading} onMove={(to) => shift(index, to)} />
          ))}
        </ol>
      )}
    </div>
  )
}
