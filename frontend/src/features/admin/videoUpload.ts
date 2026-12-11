import { readXsrfToken } from '../../services/api'
import type { AdminClip, AdminVideo } from './types'

/** The server's cap on one upload (BodyLimitFilter.VIDEO_LIMIT_BYTES): checked here first, to say so before sending. */
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024

/** Why an upload did not go through, in words for the editor, with the server's reason when it gave one. */
export class VideoUploadError extends Error {
  readonly status: number
  /** The server's reason (hevc, codec, too-long, too-large, ...), 'too-big' past the cap, or null. */
  readonly reason: string | null

  constructor(message: string, status: number, reason: string | null) {
    super(message)
    this.name = 'VideoUploadError'
    this.status = status
    this.reason = reason
  }
}

export interface VideoUpload<T = AdminVideo> {
  done: Promise<T>
  abort: () => void
}

const TOO_BIG = 'This video is larger than 50 MB. Export it shorter or at a lower quality.'

/** The problem's own sentence (the server's words are written for the editor), or a plain one per status. */
function failure(status: number, body: string, tooBig: string): VideoUploadError {
  let detail: string | null = null
  let reason: string | null = null
  try {
    const problem = JSON.parse(body) as { detail?: unknown; reason?: unknown }
    if (typeof problem.detail === 'string' && problem.detail.trim()) detail = problem.detail.trim().slice(0, 400)
    if (typeof problem.reason === 'string') reason = problem.reason
  } catch {
    // not a problem body: the status says enough
  }
  if (status === 413) return new VideoUploadError(tooBig, status, 'too-big')
  if (detail && (status === 400 || status === 409 || status === 422 || status === 507)) return new VideoUploadError(detail, status, reason)
  if (status === 401 || status === 403) return new VideoUploadError('You are signed out. Sign in again, then retry.', status, null)
  return new VideoUploadError('The upload did not go through. Try again.', status, reason)
}

/** The XSRF cookie, read first from GET /api/auth/status when missing (as the API client does). */
async function xsrfToken(): Promise<string | null> {
  const token = readXsrfToken()
  if (token) return token
  await fetch('/api/auth/status', { credentials: 'include' })
  return readXsrfToken()
}

interface Upload {
  url: string
  contentType: string
  maxBytes: number
  tooBig: string
}

type Progress = (sent: number, total: number) => void

/**
 * Sends `file` as a raw body, reporting progress (fetch cannot report upload progress). Same origin and CSRF-checked
 * like every admin request.
 */
function send<T>(file: Blob, { url, contentType, maxBytes, tooBig }: Upload, onProgress: Progress): VideoUpload<T> {
  if (file.size > maxBytes) {
    return { done: Promise.reject(new VideoUploadError(tooBig, 413, 'too-big')), abort: () => undefined }
  }
  const xhr = new XMLHttpRequest()
  let cancelled = false
  const done = new Promise<T>((resolve, reject) => {
    void xsrfToken().then((token) => {
      // cancelled while the CSRF cookie was being fetched: nothing was sent
      if (cancelled) {
        reject(new VideoUploadError('Upload cancelled.', 0, 'aborted'))
        return
      }
      xhr.open('POST', url)
      xhr.withCredentials = true
      xhr.setRequestHeader('Content-Type', contentType)
      if (token) xhr.setRequestHeader('X-XSRF-TOKEN', token)
      xhr.upload.onprogress = (e) => onProgress(e.loaded, e.lengthComputable ? e.total : file.size)
      xhr.onload = () => {
        if (xhr.status === 201) {
          try {
            resolve(JSON.parse(xhr.responseText) as T)
          } catch {
            reject(new VideoUploadError('The server answered oddly. Reload and look for the video.', xhr.status, null))
          }
          return
        }
        reject(failure(xhr.status, xhr.responseText, tooBig))
      }
      xhr.onerror = () => reject(new VideoUploadError('The connection dropped. Try again.', 0, null))
      xhr.onabort = () => reject(new VideoUploadError('Upload cancelled.', 0, 'aborted'))
      xhr.send(file)
    }, () => reject(new VideoUploadError('The connection dropped. Try again.', 0, null)))
  })
  return {
    done,
    abort: () => {
      cancelled = true
      xhr.abort()
    },
  }
}

/** A wallpaper video; the file's own name is never sent, only `name`, its label. */
export function uploadVideo(file: Blob, name: string, onProgress: Progress): VideoUpload {
  const url = `/api/admin/videos?name=${encodeURIComponent(name)}`
  return send(file, { url, contentType: 'video/mp4', maxBytes: MAX_VIDEO_BYTES, tooBig: TOO_BIG }, onProgress)
}

/** A video memory for chapter `worldId`; `maxBytes` is what the server says it takes. */
export function uploadClip(worldId: string, file: Blob, maxBytes: number, onProgress: Progress): VideoUpload<AdminClip> {
  const url = `/api/admin/worlds/${encodeURIComponent(worldId)}/videos`
  const contentType = file.type.startsWith('video/') ? file.type : 'application/octet-stream'
  const tooBig = `This video is larger than ${Math.round(maxBytes / (1024 * 1024))} MB. Trim it or export it smaller.`
  return send(file, { url, contentType, maxBytes, tooBig }, onProgress)
}
