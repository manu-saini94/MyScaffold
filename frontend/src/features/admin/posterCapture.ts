import { videoUrl } from '../scenes/wallpapers/videos'

/** The poster upload's limit is the admin body limit (1 MiB); stay clear of it. */
const MAX_POSTER_BYTES = 900 * 1024
const QUALITIES = [0.85, 0.7, 0.5, 0.35]
const LOAD_TIMEOUT_MS = 20_000
/** Every n-th pixel along each row and column is enough for an average colour. */
const STEP = 4

export type Tones = readonly [top: string, centre: string, bottom: string]

const hex = (n: number) => Math.round(n).toString(16).padStart(2, '0')

/**
 * The average colour of the top, middle and bottom thirds of an RGBA frame, as #rrggbb: the tones the contrast check
 * counts for the video (what the text may sit on). Alpha is ignored (a video frame is opaque).
 */
export function sampleTones(data: Uint8ClampedArray, width: number, height: number): Tones {
  if (width < 1 || height < 1 || data.length < width * height * 4) throw new Error('not a frame')
  const bands = [0, 1, 2].map((band) => {
    const from = Math.floor((band * height) / 3)
    const to = Math.max(from + 1, Math.floor(((band + 1) * height) / 3))
    let r = 0
    let g = 0
    let b = 0
    let n = 0
    for (let y = from; y < Math.min(to, height); y += STEP) {
      for (let x = 0; x < width; x += STEP) {
        const i = (y * width + x) * 4
        r += data[i]!
        g += data[i + 1]!
        b += data[i + 2]!
        n++
      }
    }
    return `#${hex(r / n)}${hex(g / n)}${hex(b / n)}`
  })
  return [bands[0]!, bands[1]!, bands[2]!]
}

function loaded(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => finish(new Error('The video took too long to load.')), LOAD_TIMEOUT_MS)
    function finish(error?: Error) {
      window.clearTimeout(timer)
      video.removeEventListener('loadeddata', onData)
      video.removeEventListener('error', onError)
      if (error) reject(error)
      else resolve()
    }
    const onData = () => finish()
    const onError = () => finish(new Error('This browser could not read the video.'))
    video.addEventListener('loadeddata', onData)
    video.addEventListener('error', onError)
  })
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The poster could not be made.'))), 'image/jpeg', quality),
  )
}

/**
 * The poster of uploaded video `id`: its first frame drawn on a canvas, as a JPEG under the poster limit, and the
 * frame's three tones. The video is read from our own origin (/api/media/{id}/video), so the canvas is not tainted and
 * no blob: URL is needed.
 */
export async function capturePoster(id: string, src: string = videoUrl(id)): Promise<{ poster: Blob; tones: Tones }> {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  const ready = loaded(video)
  video.src = src
  try {
    await ready
    const width = video.videoWidth
    const height = video.videoHeight
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context || width < 1 || height < 1) throw new Error('This browser could not draw the video.')
    context.drawImage(video, 0, 0, width, height)
    const tones = sampleTones(context.getImageData(0, 0, width, height).data, width, height)
    for (const quality of QUALITIES) {
      const poster = await toBlob(canvas, quality)
      if (poster.size <= MAX_POSTER_BYTES) return { poster, tones }
    }
    throw new Error('The poster came out too large.')
  } finally {
    video.removeAttribute('src')
    video.load()
  }
}
