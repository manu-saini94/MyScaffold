// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { BUNDLED_SONGS } from '../../services/music'
import { WorldEditor } from './WorldEditor'
import { GITHUB_MUSIC_ERROR } from './worldForm'
import { json, problem, renderAdmin, route, stubFetch, ULID_A } from './testSupport'
import type { AdminWorld } from './types'

// fixed songs: these tests must not depend on which files are in frontend/mp3
vi.mock('virtual:bundled-songs', () => ({
  default: [
    { path: '/assets/music/first-song.mp3', label: 'First song' },
    { path: '/assets/music/second-song.mp3', label: 'Second song' },
  ],
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const WORLD: AdminWorld = {
  id: ULID_A,
  slug: 'first-trip',
  title: 'First trip',
  subtitle: null,
  tagline: null,
  layout: 'FILM_STRIP',
  coverMediaId: null,
  themeAccent: null,
  sortOrder: 0,
  unlockAt: '2027-02-13T18:30:00Z',
  introText: null,
  outroText: null,
  musicUrl: null,
  published: true,
  momentCount: 0,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

/** Panels other than the open one are hidden: roles are only found in the open one. */
const openTab = (name: string) => fireEvent.click(screen.getByRole('tab', { name: new RegExp(`^${name}`) }))

describe('WorldEditor preview', () => {
  it('opens the chapter preview on demand, with the title as typed', async () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    stubFetch(route('GET', '/api/admin/themes', () => json([])), route('GET', '/api/admin/layouts', () => json([])))
    renderAdmin(<WorldEditor world={WORLD} />)
    openTab('Look')
    expect(screen.queryByRole('region', { name: 'Chapter preview' })).toBeNull()
    const summary = screen.getByText('Preview this chapter')
    const details = summary.closest('details')!
    details.open = true
    fireEvent(details, new Event('toggle'))
    const region = await screen.findByRole('region', { name: 'Chapter preview' })
    expect(region.querySelectorAll('h1')[0]!.textContent).toBe('First trip')
  })
})

describe('WorldEditor form validation', () => {
  it('shows field errors and sends nothing when required fields are missing', () => {
    const calls = stubFetch()
    renderAdmin(<WorldEditor />)
    fireEvent.click(screen.getByRole('button', { name: 'Create chapter' }))
    const title = screen.getByLabelText('Title')
    expect(title.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Title is required.')).toBeTruthy()
    expect(screen.getByText('Slug is required.')).toBeTruthy()
    expect(calls).toHaveLength(0)
  })

  it('offers every bundled song by name, and sends the chosen song path', async () => {
    const calls = stubFetch(route('POST', '/api/admin/worlds', () => json({ ...WORLD, id: ULID_A }, 201)))
    renderAdmin(<WorldEditor />)
    const music = screen.getByLabelText('Music') as HTMLSelectElement
    expect(music.tagName).toBe('SELECT')
    const options = [...music.options].map((o) => [o.value, o.textContent])
    expect(BUNDLED_SONGS).toHaveLength(2)
    expect(options).toEqual([
      ['', 'No music'],
      ...BUNDLED_SONGS.map((song) => [song.path, song.label]),
      ['link', 'Another link (https)'],
    ])
    expect(screen.queryByLabelText('Music link')).toBeNull()

    const song = BUNDLED_SONGS[0]!
    fireEvent.change(music, { target: { value: song.path } })
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Trip' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create chapter' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({ musicUrl: song.path })
  })

  it('takes an https link on request, warns that a GitHub page is not audio and refuses one', () => {
    const calls = stubFetch()
    renderAdmin(<WorldEditor />)
    fireEvent.change(screen.getByLabelText('Music'), { target: { value: 'link' } })
    const link = screen.getByLabelText('Music link') as HTMLInputElement
    expect(document.getElementById(link.getAttribute('aria-describedby') ?? '')?.textContent).toMatch(/github\.com\/…\/blob\/… page is not an audio file/)
    fireEvent.change(link, { target: { value: 'https://github.com/someone/repo/blob/main/frontend/mp3/a.mp3' } })
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Trip' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create chapter' }))
    expect(screen.getByText(GITHUB_MUSIC_ERROR)).toBeTruthy()
    expect(link.getAttribute('aria-invalid')).toBe('true')
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)

    fireEvent.change(screen.getByLabelText('Music'), { target: { value: '' } })
    expect(screen.queryByLabelText('Music link')).toBeNull()
  })

  it('shows a stored link in the link field and a stored song in the list', () => {
    stubFetch(route('GET', '/api/admin/themes', () => json([])), route('GET', '/api/admin/layouts', () => json([])))
    renderAdmin(<WorldEditor world={{ ...WORLD, musicUrl: 'https://music.test/a.mp3' }} />)
    expect((screen.getByLabelText('Music') as HTMLSelectElement).value).toBe('link')
    expect((screen.getByLabelText('Music link') as HTMLInputElement).value).toBe('https://music.test/a.mp3')
    cleanup()
    const song = BUNDLED_SONGS[1]!
    renderAdmin(<WorldEditor world={{ ...WORLD, musicUrl: song.path }} />)
    expect((screen.getByLabelText('Music') as HTMLSelectElement).value).toBe(song.path)
    expect(screen.queryByLabelText('Music link')).toBeNull()
  })

  it('derives the slug from the title until the slug is edited by hand', () => {
    stubFetch()
    renderAdmin(<WorldEditor />)
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Our First Trip' } })
    expect((screen.getByLabelText('Slug') as HTMLInputElement).value).toBe('our-first-trip')
    fireEvent.change(screen.getByLabelText('Slug'), { target: { value: 'custom' } })
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Another' } })
    expect((screen.getByLabelText('Slug') as HTMLInputElement).value).toBe('custom')
  })

  it('shows server field errors next to their fields', async () => {
    stubFetch(
      route('POST', '/api/admin/worlds', () =>
        json(
          {
            type: 'urn:ourstory:problem:validation-failed',
            title: 'Bad',
            status: 400,
            errors: [{ field: 'themeAccent', message: 'must be a #rrggbb colour' }],
          },
          400,
        ),
      ),
    )
    renderAdmin(<WorldEditor />)
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Trip' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create chapter' }))
    await screen.findByText('must be a #rrggbb colour')
    expect(screen.getByLabelText('Accent colour').getAttribute('aria-invalid')).toBe('true')
  })

  it('updates the layout preview label live', () => {
    stubFetch()
    renderAdmin(<WorldEditor />)
    expect(screen.getByTestId('layout-preview').textContent).toContain('Polaroid table')
    fireEvent.change(screen.getByLabelText('Layout'), { target: { value: 'CONSTELLATION' } })
    expect(screen.getByTestId('layout-preview').textContent).toContain('Constellation')
  })

  it('PUT sends every field, with unlockAt null after clearing it', async () => {
    const calls = stubFetch(
      route('GET', `/api/admin/worlds/${ULID_A}/moments`, () => json([])),
      route('PUT', `/api/admin/worlds/${ULID_A}`, () => json(WORLD)),
    )
    renderAdmin(<WorldEditor world={WORLD} />)
    fireEvent.change(screen.getByLabelText('Unlocks at'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save chapter' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true))
    expect(calls.find((c) => c.method === 'PUT')!.body).toMatchObject({
      slug: 'first-trip',
      layout: 'FILM_STRIP',
      unlockAt: null,
      published: true,
      musicUrl: null,
    })
  })
})

describe('WorldEditor wallpaper', () => {
  it('names the stored wallpaper, picks another from the fifteen and sends it; "None" clears it', async () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    const calls = stubFetch(
      route('GET', `/api/admin/worlds/${ULID_A}/moments`, () => json([])),
      route('PUT', `/api/admin/worlds/${ULID_A}`, () => json(WORLD)),
    )
    renderAdmin(<WorldEditor world={{ ...WORLD, wallpaper: 'sakura-spring' }} />)
    openTab('Look')
    const summary = screen.getByText(/^Wallpaper: Sakura spring/)
    const details = summary.closest('details')!
    details.open = true
    fireEvent(details, new Event('toggle'))
    const group = await screen.findByRole('group', { name: 'Wallpaper' })
    expect(group.querySelectorAll('input[type="radio"]')).toHaveLength(16)
    fireEvent.click(within(group).getByRole('radio', { name: 'Lotus pond' }))
    expect(screen.getByText(/^Wallpaper: Lotus pond/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Save chapter' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true))
    expect(calls.find((c) => c.method === 'PUT')!.body).toMatchObject({ wallpaper: 'lotus-pond' })

    fireEvent.click(within(group).getByRole('radio', { name: /^None/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save chapter' }))
    await waitFor(() => expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(2))
    expect(calls.filter((c) => c.method === 'PUT')[1]!.body).toMatchObject({ wallpaper: null })
    // sixteen picker tiles, each building its wallpaper: slower than most tests on a busy machine
  }, 20_000)
})

describe('WorldEditor wallpaper refusal', () => {
  it("shows the server's unreadable-wallpaper refusal next to the picker, even while the picker is closed", async () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    const message = 'no text colour of the theme reads on this wallpaper'
    stubFetch(
      route('GET', `/api/admin/worlds/${ULID_A}/moments`, () => json([])),
      route('PUT', `/api/admin/worlds/${ULID_A}`, () => problem('unreadable-palette', 422, { modes: ['light'], errors: [{ field: 'wallpaper', message }] })),
    )
    renderAdmin(<WorldEditor world={{ ...WORLD, themeId: 'night-page', wallpaper: 'rose-garden' }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Save chapter' }))
    const shown = await screen.findByText(message)
    const details = screen.getByText(/^Wallpaper: Rose garden/).closest('details')!
    expect(details.open).toBe(false)
    expect(details.nextElementSibling).toBe(shown)
  })
})

describe('WorldEditor cover fallback', () => {
  const videoRoutes = () => [
    route('GET', `/api/admin/worlds/${ULID_A}/videos`, () => json([])),
    route('GET', '/api/admin/clips/capabilities', () => json({ conversion: true, maxBytes: 1, maxSeconds: 60, maxPerChapter: 1 })),
    route('GET', `/api/admin/worlds/${ULID_A}/moments`, () => json([])),
  ]

  it("says a video chapter without a cover uses its videos' posters", async () => {
    stubFetch(...videoRoutes())
    renderAdmin(<WorldEditor world={{ ...WORLD, kind: 'VIDEO', videoCount: 0 }} />)
    openTab('Videos')
    expect(await screen.findByText("No cover (the videos' posters are used).")).toBeTruthy()
    expect(screen.queryByText('No cover (the first photo is used).')).toBeNull()
  })

  it('says a photo chapter without a cover uses its first photo', async () => {
    stubFetch(...videoRoutes())
    renderAdmin(<WorldEditor world={WORLD} />)
    openTab('Photos')
    expect(await screen.findByText('No cover (the first photo is used).')).toBeTruthy()
  })
})
