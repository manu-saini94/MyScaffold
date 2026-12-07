import { useEffect, useId, useRef, useState, type ComponentProps, type KeyboardEvent } from 'react'
import { useDispatch } from 'react-redux'
import {
  adminApi,
  useDeleteVideoMutation,
  useListVideosQuery,
  useRenameVideoMutation,
  useSetVideoPosterMutation,
} from '../../services/adminApi'
import { isWallpaperId, WALLPAPERS } from '../scenes/wallpapers/catalog'
import { WallpaperPicker } from '../scenes/wallpapers/WallpaperPicker'
import { posterUrl, rememberVideoTones, useVideoTonesVersion, videoIdOf, type WallpaperRef } from '../scenes/wallpapers/videos'
import { capturePoster } from './posterCapture'
import { describeError } from './problem'
import type { AdminVideo } from './types'
import { ConfirmButton } from './ui'
import { MAX_VIDEO_BYTES, uploadVideo, VideoUploadError } from './videoUpload'
import styles from './Admin.module.scss'
import scenes from './Scenes.module.scss'

const NAME_MAX = 80

/**
 * The admin's videos. Their tones are kept for the theme engine in an effect; a component that computes colours from
 * them depends on useVideoTonesVersion, which re-renders it once they are known.
 */
export function useAdminVideos(): AdminVideo[] | undefined {
  const { data } = useListVideosQuery()
  useEffect(() => rememberVideoTones(data), [data])
  useVideoTonesVersion()
  return data
}

/** Enter in a field of the video tools must not submit the editor's form around them. */
const keepEnter = (e: KeyboardEvent<HTMLInputElement>) => {
  if (e.key === 'Enter') e.preventDefault()
}

/** A wallpaper's name for a summary line: the drawn one's, the video's own, or a plain word while unknown. */
export function wallpaperLabel(ref: WallpaperRef | '', videos: readonly AdminVideo[] | undefined): string {
  if (!ref) return 'none'
  if (isWallpaperId(ref)) return WALLPAPERS[ref].label
  const id = videoIdOf(ref)
  return videos?.find((v) => v.id === id)?.name ?? 'your video'
}

type PickerProps = Omit<ComponentProps<typeof WallpaperPicker>, 'videos' | 'videoTools'>

/** The wallpaper picker as the admin uses it (theme and chapter editors): the fifteen, then "Your videos". */
export function AdminWallpaperPicker(props: PickerProps) {
  const videos = useAdminVideos()
  return (
    <div className={styles.wallpapers}>
      <WallpaperPicker {...props} videos={videos ?? []} videoTools={<VideoLibrary videos={videos ?? []} />} />
    </div>
  )
}

const mb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`
const seconds = (ms: number) => `${Math.round(ms / 100) / 10} s`

/** Makes and sends the poster of an uploaded video; the error is said in words. */
function usePosterMaker() {
  const [setPoster] = useSetVideoPosterMutation()
  return async (id: string): Promise<string | null> => {
    try {
      const { poster, tones } = await capturePoster(id)
      await setPoster({ id, poster, tones }).unwrap()
      return null
    } catch (error) {
      return error instanceof Error ? error.message : describeError(error)
    }
  }
}

/** The video tools folded away, as the wallpaper picker carries them. */
function VideoLibrary({ videos }: { videos: readonly AdminVideo[] }) {
  return (
    <details className={styles.picker}>
      <summary>Upload or manage your videos</summary>
      <div className={scenes.disclosed}>
        <VideoManager videos={videos} />
      </div>
    </details>
  )
}

/** Upload, rename and delete the videos; the HEVC, length and size refusals are shown as the server words them. */
export function VideoManager({ videos }: { videos: readonly AdminVideo[] }) {
  const dispatch = useDispatch()
  const fileId = useId()
  const nameId = useId()
  const [file, setFile] = useState<File | null>(null)
  const [name, setName] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const abort = useRef<(() => void) | null>(null)
  const makePoster = usePosterMaker()

  useEffect(() => () => abort.current?.(), [])

  const choose = (picked: File | null) => {
    setFile(picked)
    setError(null)
    setStatus(null)
    if (!picked) return
    if (picked.size > MAX_VIDEO_BYTES) setError('This video is larger than 50 MB. Export it shorter or at a lower quality.')
    setName(picked.name.replace(/\.[^.]*$/, '').slice(0, NAME_MAX))
  }

  const upload = async () => {
    if (!file) return
    setError(null)
    setStatus(null)
    setProgress(0)
    const sending = uploadVideo(file, name.trim() || 'Video', (sent, total) => setProgress(total ? sent / total : 0))
    abort.current = sending.abort
    try {
      const video = await sending.done
      setProgress(null)
      setStatus('Making its poster…')
      dispatch(adminApi.util.invalidateTags(['AdminVideos']))
      const posterError = await makePoster(video.id)
      setStatus(posterError ? null : `"${video.name}" is ready to choose.`)
      if (posterError) setError(`Uploaded, but its poster could not be made: ${posterError}`)
      setFile(null)
    } catch (e) {
      setProgress(null)
      setError(e instanceof VideoUploadError ? e.message : 'The upload did not go through. Try again.')
    } finally {
      abort.current = null
    }
  }

  const busy = progress !== null || status === 'Making its poster…'
  return (
    <div className={scenes.videoTools}>
      <p className={styles.muted}>
        An MP4 or an iPhone MOV up to 60 seconds, 1920x1080 and 50 MB, in H.264 (on an iPhone, set Settings &gt; Camera
        &gt; Formats to &quot;Most Compatible&quot;, or export as &quot;Most Compatible&quot;). It always plays muted and
        looping; where and when it was filmed is removed when it is kept. Its sound stays inside the file, never played:
        export it without sound to make it smaller.
      </p>
      <div className={styles.row}>
        <label htmlFor={fileId}>Video file</label>
        <input id={fileId} type="file" accept=".mp4,.mov,video/mp4,video/quicktime" disabled={busy} onChange={(e) => choose(e.target.files?.[0] ?? null)} />
      </div>
      {file && (
        <div className={styles.row}>
          <label htmlFor={nameId}>Name</label>
          <input id={nameId} value={name} maxLength={NAME_MAX} disabled={busy} onKeyDown={keepEnter} onChange={(e) => setName(e.target.value)} />
          <button type="button" className={styles.btn} disabled={busy || file.size > MAX_VIDEO_BYTES} onClick={() => void upload()}>
            Upload
          </button>
          {progress !== null && (
            <button type="button" className={styles.btnGhost} onClick={() => abort.current?.()}>
              Cancel
            </button>
          )}
        </div>
      )}
      {progress !== null && (
        <div
          className={styles.progress}
          role="progressbar"
          aria-label="Upload"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <div style={{ transform: `scaleX(${progress})` }} />
        </div>
      )}
      {status && (
        <p className={styles.muted} role="status">
          {status}
        </p>
      )}
      {error && (
        <p className={styles.fieldError} role="alert">
          {error}
        </p>
      )}
      {videos.length > 0 && (
        <ul className={styles.list} aria-label="Your videos">
          {videos.map((v) => (
            <VideoRow key={v.id} video={v} makePoster={makePoster} />
          ))}
        </ul>
      )}
    </div>
  )
}

function VideoRow({ video, makePoster }: { video: AdminVideo; makePoster: (id: string) => Promise<string | null> }) {
  const nameId = useId()
  const [name, setName] = useState(video.name)
  const [rename, renaming] = useRenameVideoMutation()
  const [remove, removal] = useDeleteVideoMutation()
  const [posterError, setPosterError] = useState<string | null>(null)
  const [posting, setPosting] = useState(false)
  const inUse = removal.error ? usage(removal.error) : null

  const retryPoster = async () => {
    setPosting(true)
    setPosterError(await makePoster(video.id))
    setPosting(false)
  }

  return (
    <li>
      <div className={styles.field}>
        {video.ready && (
          <img className={`${scenes.poster} ${scenes.whole}`} src={posterUrl(video.id)} alt={`First frame of ${video.name}`} loading="lazy" />
        )}
        <label htmlFor={nameId}>Name</label>
        <span className={styles.row}>
          <input id={nameId} value={name} maxLength={NAME_MAX} onKeyDown={keepEnter} onChange={(e) => setName(e.target.value)} />
          <button
            type="button"
            className={styles.btnGhost}
            disabled={renaming.isLoading || !name.trim() || name === video.name}
            onClick={() => void rename({ id: video.id, name })}
          >
            Rename
          </button>
          <ConfirmButton label="Delete" confirmLabel="Delete this video" busy={removal.isLoading} onConfirm={() => void remove(video.id)} />
        </span>
        <span className={styles.muted}>
          {video.width}x{video.height}, {seconds(video.durationMs)}, {mb(video.sizeBytes)}
          {video.hasAudio ? '. It keeps its sound inside, never played: export it without sound to make it smaller.' : ''}
          {video.ready ? '' : '. No poster yet: it cannot be chosen.'}
        </span>
        {!video.ready && (
          <button type="button" className={styles.btnGhost} disabled={posting} onClick={() => void retryPoster()}>
            Make the poster again
          </button>
        )}
        {posterError && (
          <span className={styles.fieldError} role="alert">
            {posterError}
          </span>
        )}
        {renaming.error && (
          <span className={styles.fieldError} role="alert">
            {describeError(renaming.error)}
          </span>
        )}
        {removal.error && (
          <span className={styles.fieldError} role="alert">
            {inUse ?? describeError(removal.error)}
          </span>
        )}
      </div>
    </li>
  )
}

/** The 409 video-in-use answer as a sentence naming the themes and chapters, or null for any other error. */
function usage(error: unknown): string | null {
  const data = (error as { data?: { type?: unknown; usedBy?: { themes?: unknown; chapters?: unknown } } } | null)?.data
  if (data?.type !== 'urn:ourstory:problem:video-in-use') return null
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : [])
  const parts = [
    ...list(data.usedBy?.themes).map((t) => `theme ${t}`),
    ...list(data.usedBy?.chapters).map((c) => `chapter ${c}`),
  ]
  return `It is still the wallpaper of ${parts.join(', ')}. Choose another wallpaper there first.`
}
