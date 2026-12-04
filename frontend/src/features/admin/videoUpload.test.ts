// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_VIDEO_BYTES, uploadVideo, VideoUploadError } from './videoUpload'

/** A stand-in XMLHttpRequest that records what was sent and answers when the test says. */
class FakeXhr {
  static last: FakeXhr | null = null
  method = ''
  url = ''
  headers: Record<string, string> = {}
  body: unknown = null
  withCredentials = false
  status = 0
  responseText = ''
  upload: { onprogress: ((e: { loaded: number; total: number; lengthComputable: boolean }) => void) | null } = { onprogress: null }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  onabort: (() => void) | null = null
  aborted = false

  constructor() {
    FakeXhr.last = this
  }
  open(method: string, url: string) {
    this.method = method
    this.url = url
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value
  }
  send(body: unknown) {
    this.body = body
  }
  abort() {
    this.aborted = true
    this.onabort?.()
  }
  answer(status: number, body: unknown) {
    this.status = status
    this.responseText = typeof body === 'string' ? body : JSON.stringify(body)
    this.onload?.()
  }
}

const sent = async () => {
  await vi.waitFor(() => expect(FakeXhr.last?.body).not.toBeNull())
  return FakeXhr.last!
}

beforeEach(() => {
  FakeXhr.last = null
  vi.stubGlobal('XMLHttpRequest', FakeXhr)
  document.cookie = 'XSRF-TOKEN=token-123'
})

afterEach(() => {
  vi.unstubAllGlobals()
  document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
})

const clip = (bytes = 2048) => new Blob([new Uint8Array(bytes)], { type: 'video/mp4' })

describe('uploadVideo', () => {
  it('posts the raw file to our own admin route with the CSRF header, the label as name, and reports progress', async () => {
    const progress = vi.fn()
    const upload = uploadVideo(clip(), 'Beach & dusk', progress)
    const xhr = await sent()
    expect(xhr.method).toBe('POST')
    expect(xhr.url).toBe('/api/admin/videos?name=Beach%20%26%20dusk')
    expect(xhr.headers['Content-Type']).toBe('video/mp4')
    expect(xhr.headers['X-XSRF-TOKEN']).toBe('token-123')
    expect(xhr.withCredentials).toBe(true)
    expect(xhr.body).toBeInstanceOf(Blob)

    xhr.upload.onprogress?.({ loaded: 1024, total: 2048, lengthComputable: true })
    expect(progress).toHaveBeenLastCalledWith(1024, 2048)
    xhr.answer(201, { id: '01JD3X5W8E2R7T9Y4V6H0Q1P2A', name: 'Beach & dusk', ready: false })
    await expect(upload.done).resolves.toMatchObject({ id: '01JD3X5W8E2R7T9Y4V6H0Q1P2A', ready: false })
  })

  it('shows the server\'s own words for a refused video (HEVC: export as Most Compatible)', async () => {
    const upload = uploadVideo(clip(), 'Phone clip', () => undefined)
    const xhr = await sent()
    xhr.answer(422, {
      type: 'urn:ourstory:problem:unsupported-video',
      status: 422,
      reason: 'hevc',
      detail: 'This video is HEVC (H.265), which not every browser plays. Export it again as "Most Compatible" (H.264).',
    })
    const error = await upload.done.catch((e: unknown) => e)
    expect(error).toBeInstanceOf(VideoUploadError)
    expect((error as VideoUploadError).reason).toBe('hevc')
    expect((error as VideoUploadError).message).toContain('Most Compatible')
  })

  it('says plainly when it is too large, before sending when it can tell', async () => {
    const big = { size: MAX_VIDEO_BYTES + 1, type: 'video/mp4' } as Blob
    const refused = await uploadVideo(big, 'Long', () => undefined).done.catch((e: unknown) => e)
    expect((refused as VideoUploadError).reason).toBe('too-big')
    expect(FakeXhr.last).toBeNull()

    const upload = uploadVideo(clip(), 'Clip', () => undefined)
    ;(await sent()).answer(413, '')
    const error = (await upload.done.catch((e: unknown) => e)) as VideoUploadError
    expect(error.message).toContain('larger than 50 MB')
  })

  it('can be cancelled, and a dropped connection says so', async () => {
    const upload = uploadVideo(clip(), 'Clip', () => undefined)
    const xhr = await sent()
    upload.abort()
    expect(xhr.aborted).toBe(true)
    expect(((await upload.done.catch((e: unknown) => e)) as VideoUploadError).reason).toBe('aborted')

    const second = uploadVideo(clip(), 'Clip', () => undefined)
    ;(await sent()).onerror?.()
    expect(((await second.done.catch((e: unknown) => e)) as VideoUploadError).message).toContain('connection dropped')
  })
})
