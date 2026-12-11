// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { json, noContent, renderAdmin, route, stubFetch, ULID_A, ULID_B, ULID_C } from './testSupport'
import type { AdminClip } from './types'
import { VideosEditor } from './VideosEditor'
import { WorldEditor } from './WorldEditor'

vi.mock('virtual:bundled-songs', () => ({ default: [] }))

const clip = (id: string, over: Partial<AdminClip> = {}): AdminClip => ({
  id,
  caption: null,
  status: 'READY',
  failure: null,
  width: 1280,
  height: 720,
  durationMs: 65_000,
  hasAudio: true,
  sizeBytes: 1000,
  hasPoster: true,
  sortOrder: 0,
  createdAt: '2026-01-01T00:00:00Z',
  ...over,
})

class FakeXhr {
  static last: FakeXhr | null = null
  url = ''
  status = 0
  responseText = ''
  withCredentials = false
  upload: { onprogress: unknown } = { onprogress: null }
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
  send() {}
  abort() {
    this.onabort?.()
  }
  answer(status: number, body: unknown) {
    this.status = status
    this.responseText = JSON.stringify(body)
    this.onload?.()
  }
}

const LIST = `/api/admin/worlds/${ULID_A}/videos`

const handlers = (clips: AdminClip[]) => [
  route('GET', LIST, () => json(clips)),
  route('GET', '/api/admin/clips/capabilities', () => json({ conversion: true, maxBytes: 524_288_000, maxSeconds: 600, maxPerChapter: 100 })),
]

beforeEach(() => {
  FakeXhr.last = null
  vi.stubGlobal('XMLHttpRequest', FakeXhr)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('VideosEditor', () => {
  it('shows each video with its length or why it is not ready', async () => {
    stubFetch(...handlers([clip(ULID_B), clip(ULID_C, { status: 'FAILED', failure: 'It is too long.', hasPoster: false })]))
    renderAdmin(<VideosEditor worldId={ULID_A} />)
    expect(await screen.findByText('1:05')).toBeTruthy()
    expect(screen.getByText('It is too long.')).toBeTruthy()
    expect(await screen.findByText(/Up to 10 minutes and 500 MB/)).toBeTruthy()
  })

  it('saves a caption on leaving the field and sends a new order', async () => {
    const calls = stubFetch(
      ...handlers([clip(ULID_B), clip(ULID_C)]),
      route('PATCH', `/api/admin/clips/${ULID_B}`, () => json(clip(ULID_B, { caption: 'Goa' }))),
      route('PUT', `${LIST}/order`, () => json([clip(ULID_C), clip(ULID_B)])),
    )
    renderAdmin(<VideosEditor worldId={ULID_A} />)
    const field = await screen.findByLabelText('Caption (video 1)')
    fireEvent.change(field, { target: { value: ' Goa ' } })
    fireEvent.blur(field)
    await waitFor(() => expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ caption: 'Goa' }))
    fireEvent.click(screen.getByRole('button', { name: 'Move down (video 1)' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ orderedIds: [ULID_C, ULID_B] }))
  })

  it('deletes only after a second press', async () => {
    const calls = stubFetch(...handlers([clip(ULID_B)]), route('DELETE', `/api/admin/clips/${ULID_B}`, () => noContent()))
    renderAdmin(<VideosEditor worldId={ULID_A} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete (video 1)' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE')).toBe(true))
  })

  it('uploads a chosen file and says why one was refused', async () => {
    stubFetch(...handlers([]))
    const busy = vi.fn()
    renderAdmin(<VideosEditor worldId={ULID_A} onBusy={busy} />)
    const input = (await screen.findByLabelText('Add videos')) as HTMLInputElement
    await waitFor(() => expect(input.disabled).toBe(false))
    fireEvent.change(input, { target: { files: [new File(['x'], 'beach.mov', { type: 'video/quicktime' })] } })
    await waitFor(() => expect(FakeXhr.last?.url).toBe(LIST))
    expect(busy).toHaveBeenLastCalledWith(true)
    FakeXhr.last!.answer(422, { detail: 'It is longer than 10 minutes.' })
    expect(await screen.findByText('beach.mov: It is longer than 10 minutes.')).toBeTruthy()
    expect(busy).toHaveBeenLastCalledWith(false)
  })
})

describe('reel effects', () => {
  const PUT = `/api/admin/clips/${ULID_B}/effects`

  async function openEffects() {
    const calls = stubFetch(
      ...handlers([clip(ULID_B), clip(ULID_C)]),
      route('PUT', PUT, () => json(clip(ULID_B))),
    )
    renderAdmin(<VideosEditor worldId={ULID_A} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Effects (video 1)' }))
    return calls
  }

  it('previews a filter at once and saves it', async () => {
    const calls = await openEffects()
    fireEvent.change(screen.getByLabelText('Filter'), { target: { value: 'MONO' } })
    expect((screen.getByLabelText('Preview') as HTMLVideoElement).style.filter).toContain('grayscale')
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ filter: 'MONO', transition: 'CUT', trimStartMs: 0, trimEndMs: null }),
    )
  })

  it('shows the change into the next video when a transition is chosen', async () => {
    await openEffects()
    expect(screen.queryByAltText('The next video')).toBeNull()
    fireEvent.change(screen.getByLabelText('Into the next video'), { target: { value: 'ZOOM' } })
    expect(screen.getByAltText('The next video').className).toContain('zoom')
    fireEvent.click(screen.getByRole('button', { name: 'Back to this video' }))
    expect(screen.queryByAltText('The next video')).toBeNull()
  })

  it('saves a trim on Enter, and refuses one that leaves less than a second', async () => {
    const calls = await openEffects()
    const start = screen.getByLabelText('Start at (seconds)')
    fireEvent.change(start, { target: { value: '64.5' } })
    fireEvent.blur(start)
    expect(screen.getByText(/Leave at least one second/)).toBeTruthy()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
    fireEvent.change(start, { target: { value: '2.5' } })
    fireEvent.keyDown(start, { key: 'Enter' })
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toMatchObject({ trimStartMs: 2500, trimEndMs: null }))
  })

  it('plays the reel of the ready videos', async () => {
    stubFetch(...handlers([clip(ULID_B, { status: 'PROCESSING' }), clip(ULID_C)]))
    renderAdmin(<VideosEditor worldId={ULID_A} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Play the reel' }))
    expect(screen.getByText('1 of 1')).toBeTruthy()
  })
})

describe('a new video chapter', () => {
  it('is created as VIDEO and its tab is called Videos', async () => {
    const calls = stubFetch(route('POST', '/api/admin/worlds', () => json({ id: ULID_A }, 201)))
    renderAdmin(<WorldEditor />)
    fireEvent.click(screen.getByLabelText('Videos'))
    expect(screen.getByRole('tab', { name: 'Videos' })).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Films' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create chapter' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ kind: 'VIDEO', slug: 'films' }))
  })
})
