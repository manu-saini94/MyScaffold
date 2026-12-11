// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { json, problem, renderAdmin, route, stubFetch, ULID_A, ULID_B, ULID_C } from './testSupport'
import type { AdminVideo } from './types'
import { AdminWallpaperPicker } from './VideoWallpapers'
import { rememberVideoTones, useVideoTonesVersion, videoTones } from '../scenes/wallpapers/videos'

vi.mock('./posterCapture', () => ({
  capturePoster: vi.fn(async () => ({
    poster: new Blob(['0'], { type: 'image/jpeg' }),
    tones: ['#f0dcc8', '#1e1e1e', '#000000'],
  })),
}))
const { capturePoster } = await import('./posterCapture')

const video = (id: string, name: string, ready: boolean, usedBy = { themes: [] as string[], chapters: [] as string[] }): AdminVideo => ({
  id,
  name,
  width: 1280,
  height: 720,
  durationMs: 8000,
  hasAudio: true,
  sizeBytes: 4 * 1024 * 1024,
  ready,
  tones: ready ? ['#aabbcc', '#aabbcc', '#aabbcc'] : [],
  createdAt: '2026-11-12T10:00:00Z',
  usedBy,
})

/** The upload's XMLHttpRequest: records what it was asked and answers when the test says. */
class FakeXhr {
  static last: FakeXhr | null = null
  url = ''
  body: unknown = null
  status = 0
  responseText = ''
  withCredentials = false
  upload: { onprogress: ((e: { loaded: number; total: number; lengthComputable: boolean }) => void) | null } = { onprogress: null }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  onabort: (() => void) | null = null
  constructor() {
    FakeXhr.last = this
  }
  open(_method: string, url: string) {
    this.url = url
  }
  setRequestHeader() {}
  send(body: unknown) {
    this.body = body
  }
  abort() {}
  answer(status: number, body: unknown) {
    this.status = status
    this.responseText = JSON.stringify(body)
    this.onload?.()
  }
}

/**
 * Never reports anything on screen, so no tile builds its wallpaper. Without this, jsdom (no IntersectionObserver)
 * draws all fifteen, and every role query walks them: past the 5s timeout in a full run. WallpaperPicker.test.tsx
 * covers the tiles.
 */
class NothingOnScreen {
  observe() {}
  disconnect() {}
}

beforeEach(() => {
  window.matchMedia = vi.fn((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as never
  FakeXhr.last = null
  vi.stubGlobal('XMLHttpRequest', FakeXhr)
  vi.stubGlobal('IntersectionObserver', NothingOnScreen)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

const picker = (onChange = vi.fn()) => renderAdmin(<AdminWallpaperPicker label="Wallpaper" mode="light" value="" noneLabel="None" onChange={onChange} />)

const chooseFile = (name: string, bytes = 1024) => {
  fireEvent.click(screen.getByText('Upload or manage your videos'))
  const file = new File([new Uint8Array(bytes)], name, { type: 'video/mp4' })
  fireEvent.change(screen.getByLabelText('Video file'), { target: { files: [file] } })
}

describe('the admin wallpaper picker: your videos', () => {
  it('offers the ready videos to choose, and the others with a way to make their poster', async () => {
    stubFetch(route('GET', '/api/admin/videos', () => json([video(ULID_A, 'Beach at dusk', true), video(ULID_B, 'Half done', false)])))
    const onChange = vi.fn()
    picker(onChange)
    fireEvent.click(await screen.findByRole('radio', { name: 'Beach at dusk' }))
    expect(onChange).toHaveBeenLastCalledWith(`video:${ULID_A}`)
    expect(screen.queryByRole('radio', { name: 'Half done' })).toBeNull()
    fireEvent.click(screen.getByText('Upload or manage your videos'))
    expect(screen.getByRole('button', { name: 'Make the poster again' })).toBeTruthy()
    expect(screen.getAllByText(/keeps its sound inside, never played/)).toHaveLength(2)
    // the ready one's tones are kept for the theme engine once the list arrives
    expect(videoTones(ULID_A)).toEqual(['#aabbcc', '#aabbcc', '#aabbcc'])
    // an iPhone's QuickTime file can be picked too
    expect(screen.getByLabelText('Video file').getAttribute('accept')).toBe('.mp4,.mov,video/mp4,video/quicktime')
  })

  it('uploads with progress, then makes the poster from the uploaded video and sends it with its tones', async () => {
    let listed: AdminVideo[] = []
    const calls = stubFetch(
      route('GET', '/api/admin/videos', () => json(listed)),
      route('POST', `/api/admin/videos/${ULID_C}/poster`, () => json(video(ULID_C, 'Our beach', true))),
    )
    picker()
    await waitFor(() => expect(calls.some((c) => c.path === '/api/admin/videos')).toBe(true))
    chooseFile('Our beach.mp4')
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Our beach')
    fireEvent.click(screen.getByRole('button', { name: 'Upload' }))

    await waitFor(() => expect(FakeXhr.last?.body).toBeInstanceOf(Blob))
    expect(FakeXhr.last!.url).toBe('/api/admin/videos?name=Our%20beach')
    FakeXhr.last!.upload.onprogress?.({ loaded: 512, total: 1024, lengthComputable: true })
    await waitFor(() => expect(screen.getByRole('progressbar', { name: 'Upload' }).getAttribute('aria-valuenow')).toBe('50'))

    listed = [video(ULID_C, 'Our beach', false)]
    FakeXhr.last!.answer(201, video(ULID_C, 'Our beach', false))
    await screen.findByText('"Our beach" is ready to choose.')
    expect(capturePoster).toHaveBeenCalledWith(ULID_C)
    const poster = calls.find((c) => c.method === 'POST' && c.path.endsWith('/poster'))!
    expect(new URLSearchParams(poster.search).get('top')).toBe('#f0dcc8')
    expect(new URLSearchParams(poster.search).get('bottom')).toBe('#000000')
    expect(poster.headers.get('Content-Type')).toBe('image/jpeg')
  })

  it("shows the server's HEVC refusal as it words it", async () => {
    stubFetch(route('GET', '/api/admin/videos', () => json([])))
    picker()
    chooseFile('IMG_0001.mp4')
    fireEvent.click(screen.getByRole('button', { name: 'Upload' }))
    await waitFor(() => expect(FakeXhr.last?.body).toBeInstanceOf(Blob))
    FakeXhr.last!.answer(422, {
      type: 'urn:ourstory:problem:unsupported-video',
      status: 422,
      reason: 'hevc',
      detail: 'This video is HEVC (H.265), which not every browser plays. Export it again as "Most Compatible" (H.264).',
    })
    expect((await screen.findByRole('alert')).textContent).toContain('Most Compatible')
    expect(capturePoster).not.toHaveBeenCalled()
  })

  it('refuses a file over 50 MB before sending it', async () => {
    stubFetch(route('GET', '/api/admin/videos', () => json([])))
    picker()
    chooseFile('long.mp4', 50 * 1024 * 1024 + 1)
    expect(screen.getByRole('alert').textContent).toContain('larger than 50 MB')
    expect((screen.getByRole('button', { name: 'Upload' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('a video in use is not deleted: the refusal names where it is used', async () => {
    stubFetch(
      route('GET', '/api/admin/videos', () => json([video(ULID_A, 'Beach at dusk', true, { themes: ['sea-live'], chapters: ['our-firsts'] })])),
      route('DELETE', `/api/admin/videos/${ULID_A}`, () =>
        problem('video-in-use', 409, { usedBy: { themes: ['sea-live'], chapters: ['our-firsts'] } }),
      ),
    )
    picker()
    await screen.findByRole('radio', { name: 'Beach at dusk' })
    fireEvent.click(screen.getByText('Upload or manage your videos'))
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete this video' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'It is still the wallpaper of theme sea-live, chapter our-firsts. Choose another wallpaper there first.',
    )
  })

  it('a component that colours from video tones re-renders when new tones arrive', () => {
    const seen: number[] = []
    function Probe() {
      seen.push(useVideoTonesVersion())
      return null
    }
    render(<Probe />)
    act(() => rememberVideoTones([{ id: '01JD3X5W8E2R7T9Y4V6H0Q1P2Z', tones: ['#010203', '#040506', '#070809'] }]))
    expect(seen.length).toBeGreaterThan(1)
    expect(seen[seen.length - 1]).toBeGreaterThan(seen[0]!)
  })
})
