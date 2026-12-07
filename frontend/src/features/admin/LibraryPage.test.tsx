// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { LibraryPage } from './LibraryPage'
import { json, noContent, problem, renderAdmin, route, stubFetch, ULID_A } from './testSupport'
import type { AdminVideo } from './types'

const VIDEO: AdminVideo = {
  id: ULID_A,
  name: 'Beach at dusk',
  width: 1280,
  height: 720,
  durationMs: 8000,
  hasAudio: false,
  sizeBytes: 4 * 1024 * 1024,
  ready: true,
  tones: ['#aabbcc', '#aabbcc', '#aabbcc'],
  createdAt: '2026-11-12T10:00:00Z',
  usedBy: { themes: [], chapters: [] },
}

const library = (videos: () => Response, ...extra: Parameters<typeof stubFetch>) => {
  const calls = stubFetch(
    ...extra,
    route('GET', '/api/admin/videos', videos),
    route('GET', '/api/admin/media', () => json({ items: [], page: 0, size: 60, total: 0 })),
  )
  renderAdmin(<LibraryPage />)
  return calls
}

const videoSection = () => within(screen.getByRole('region', { name: 'Videos' }))

beforeEach(() => {
  window.matchMedia = vi.fn((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as never
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('LibraryPage: videos', () => {
  it('lists the uploaded videos with their poster and the upload, without opening anything', async () => {
    library(() => json([VIDEO]))
    const poster = await screen.findByRole('img', { name: 'First frame of Beach at dusk' })
    expect(poster.getAttribute('src')).toBe(`/api/media/${ULID_A}/poster`)
    expect(videoSection().getByLabelText('Video file')).toBeTruthy()
    expect((videoSection().getByLabelText('Name') as HTMLInputElement).value).toBe('Beach at dusk')
  })

  it('shows no poster for a video that has none yet, and offers to make it', async () => {
    library(() => json([{ ...VIDEO, ready: false, tones: [] }]))
    await screen.findByRole('button', { name: 'Make the poster again' })
    expect(screen.queryByRole('img', { name: 'First frame of Beach at dusk' })).toBeNull()
  })

  it('renames and deletes through the video endpoints', async () => {
    const calls = library(
      () => json([VIDEO]),
      route('PATCH', `/api/admin/videos/${ULID_A}`, () => json({ ...VIDEO, name: 'Sunset' })),
      route('DELETE', `/api/admin/videos/${ULID_A}`, () => noContent()),
    )
    await screen.findByRole('img', { name: 'First frame of Beach at dusk' })
    fireEvent.change(videoSection().getByLabelText('Name'), { target: { value: 'Sunset' } })
    fireEvent.click(videoSection().getByRole('button', { name: 'Rename' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ name: 'Sunset' }))
    fireEvent.click(videoSection().getByRole('button', { name: 'Delete' }))
    fireEvent.click(videoSection().getByRole('button', { name: 'Delete this video' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE')).toBe(true))
  })

  it('says when there are no videos yet', async () => {
    library(() => json([]))
    expect(await screen.findByText('No videos yet.')).toBeTruthy()
  })

  it('says when the videos cannot be loaded, instead of claiming there are none', async () => {
    library(() => problem('boom', 500))
    expect(await videoSection().findByRole('alert')).toBeTruthy()
    expect(screen.queryByText('No videos yet.')).toBeNull()
  })
})

describe('LibraryPage: wording', () => {
  it('speaks of chapters, never of worlds', async () => {
    library(() => json([]))
    await screen.findByText('No photos yet. Import some first.')
    expect(screen.getByLabelText('Only photos not used in any chapter (this page)')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/\bworlds?\b/i)
  })
})
