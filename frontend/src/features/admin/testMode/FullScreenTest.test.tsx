// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { LazyMotion, MotionGlobalConfig, domMax } from 'motion/react'
import { PROGRESS_KEY } from '../../../services/progress'
import { bootThemeLayers } from '../../../themes/layers'
import { installDomStubs, showAll } from '../../world/test-support'
import { json, renderAdmin, route, stubFetch, ULID_A, ULID_B, type Call } from '../testSupport'
import type { AdminWorld } from '../types'
import { EMPTY_DRAFT } from '../worldForm'
import { FullScreenTest, type FullScreenTestProps } from './FullScreenTest'

vi.mock('../../../worlds/PolaroidTable/index', async () => ({
  default: (await import('../../../worlds/_placeholder/PlaceholderLayout')).PlaceholderLayout,
}))
vi.mock('../../../components/Lightbox/LightboxImpl', async () => {
  const { useEffect } = await import('react')
  return {
    default: function FakeViewer({ index, onView }: { index: number; onView?: (i: number) => void }) {
      useEffect(() => {
        onView?.(index)
      }, [index, onView])
      return <p>viewer at {index}</p>
    },
  }
})

const world = (id: string, title: string): AdminWorld => ({
  id, slug: title.toLowerCase().replace(/\s+/g, '-'), title, subtitle: null, tagline: null, layout: 'POLAROID_TABLE', coverMediaId: null, themeAccent: null,
  sortOrder: 0, unlockAt: null, introText: 'Read me first.', outroText: null, musicUrl: null, published: false, momentCount: 2,
  createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
})
const FIRST = world(ULID_A, 'First trip')
const SECOND = world(ULID_B, 'Second trip')
const moment = (i: number) => ({
  id: `m${i}`, mediaId: `MEDIA${i}`, caption: `Photo ${i}`, note: null, happenedOn: null, place: null, sortOrder: i, favourite: false,
  mimeType: 'image/jpeg', width: 4, height: 3, lqip: null, dominantColor: null, takenAt: null,
})

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true
})
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false
})
beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  installDomStubs()
  bootThemeLayers()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function open(over: Partial<FullScreenTestProps> = {}, worlds: AdminWorld[] = [FIRST, SECOND]) {
  const calls = stubFetch(
    route('GET', '/api/admin/worlds', () => json(worlds)),
    route('GET', `/api/admin/worlds/${ULID_A}/moments`, () => json([moment(1), moment(2)])),
    route('GET', `/api/admin/worlds/${ULID_B}/moments`, () => json([moment(3)])),
    route('GET', '/api/admin/themes', () => json([])),
    route('GET', '/api/admin/layouts', () => json([])),
    route('GET', '/api/admin/videos', () => json([])),
    route('GET', '/api/admin/media', () => json({ items: [], page: 0, size: 12, total: 0 })),
  )
  const handlers = { onApply: vi.fn(), onDiscard: vi.fn(), onBack: vi.fn() }
  const props: FullScreenTestProps = {
    title: 'Theme: Mine',
    overrides: {},
    applyLabel: 'Apply: save this theme',
    applyNote: 'Nothing is saved until you Apply.',
    ...handlers,
    ...over,
  }
  const view = renderAdmin(
    <LazyMotion features={domMax} strict>
      <main data-testid="page-behind">the editor</main>
      <FullScreenTest {...props} />
    </LazyMotion>,
  )
  return { calls, ...handlers, ...view }
}

const drawer = () => screen.getByRole('complementary', { name: 'Test controls' })
const nothingWritten = (calls: Call[]) => calls.every((c) => c.method === 'GET' && c.path.startsWith('/api/admin/'))

describe('FullScreenTest', () => {
  it('draws a real saved chapter from the admin endpoints: its intro, then its own photos', async () => {
    const { calls } = open()
    expect(await screen.findByRole('heading', { level: 1, name: 'First trip' })).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }))
    expect(await screen.findByRole('button', { name: 'Open Photo 1' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Open Photo 2' })).toBeTruthy()
    // only the admin's own read endpoints: no viewer endpoint (an unpublished chapter has none), nothing written
    expect(nothingWritten(calls)).toBe(true)
    expect(calls.some((c) => c.path.startsWith('/api/worlds'))).toBe(false)
  })

  it('records no viewing progress while it is tried', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Open Photo 2' }))
    await screen.findByText('viewer at 1')
    showAll()
    await screen.findByRole('region', { name: 'End of chapter' })
    expect(localStorage.getItem(PROGRESS_KEY)).toBeNull()
  })

  it('shows the draft chapter, not the saved one, for the chapter being edited', async () => {
    open({ overrides: { chapter: { worldId: ULID_A, draft: { ...EMPTY_DRAFT, title: 'Unsaved title', slug: 'first-trip', introText: 'Draft intro.' } } } })
    expect(await screen.findByRole('heading', { level: 1, name: 'Unsaved title' })).toBeTruthy()
    expect(screen.getByText('Draft intro.')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'First trip' })).toBeNull()
    expect(within(drawer()).getByRole('option', { name: 'Unsaved title (your draft)' })).toBeTruthy()
  })

  it('offers a chapter not created yet, first, and shows it on the library photos', async () => {
    open({ overrides: { chapter: { draft: { ...EMPTY_DRAFT, title: 'Brand new' } } } })
    expect(await screen.findByRole('heading', { level: 1, name: 'Brand new' })).toBeTruthy()
    const options = within(drawer()).getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual(['Brand new (not created yet)', 'First trip', 'Second trip'])
  })

  it('falls back to a sample chapter when there is none', async () => {
    open({}, [])
    expect(await screen.findByRole('heading', { level: 1, name: 'Sample chapter' })).toBeTruthy()
    expect(within(drawer()).getByRole('option', { name: 'Sample chapter (your library photos)' })).toBeTruthy()
  })

  it('switches chapter from the drawer', async () => {
    open()
    await screen.findByRole('heading', { level: 1, name: 'First trip' })
    fireEvent.change(within(drawer()).getByLabelText('Chapter'), { target: { value: ULID_B } })
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Second trip' })).toBeTruthy(), { timeout: 4000 })
  })

  it('pins light or dark without touching the site mode', async () => {
    open()
    await screen.findByRole('heading', { level: 1, name: 'First trip' })
    const site = document.documentElement.dataset.mode
    const dark = within(drawer()).getByRole('button', { name: 'Dark' })
    fireEvent.click(dark)
    expect(dark.getAttribute('aria-pressed')).toBe('true')
    expect(within(drawer()).getByRole('button', { name: 'Light' }).getAttribute('aria-pressed')).toBe('false')
    await waitFor(() => expect(document.querySelector('[data-plain-mode]')?.getAttribute('data-plain-mode')).toBe('dark'))
    expect(document.documentElement.dataset.mode).toBe(site)
    expect(localStorage.getItem('our-story-mode')).toBeNull()
  })

  it('Apply and Back call their handlers; Discard asks first', async () => {
    const { onApply, onBack, onDiscard } = open()
    await screen.findByRole('heading', { level: 1, name: 'First trip' })
    fireEvent.click(within(drawer()).getByRole('button', { name: 'Apply: save this theme' }))
    expect(onApply).toHaveBeenCalledTimes(1)
    fireEvent.click(within(drawer()).getByRole('button', { name: 'Back to editor' }))
    expect(onBack).toHaveBeenCalledTimes(1)
    fireEvent.click(within(drawer()).getByRole('button', { name: 'Discard changes' }))
    expect(onDiscard).not.toHaveBeenCalled()
    fireEvent.click(within(drawer()).getByRole('button', { name: 'Yes, discard' }))
    expect(onDiscard).toHaveBeenCalledTimes(1)
  })

  it('Escape goes back to the editor', async () => {
    const { onBack } = open()
    await screen.findByRole('heading', { level: 1, name: 'First trip' })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('folds the controls down to the title bar and back', async () => {
    open()
    await screen.findByRole('heading', { level: 1, name: 'First trip' })
    const toggle = within(drawer()).getByRole('button', { name: 'Hide controls' })
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(within(drawer()).queryByRole('button', { name: 'Back to editor' })).toBeNull()
    fireEvent.click(within(drawer()).getByRole('button', { name: 'Show controls' }))
    expect(within(drawer()).getByRole('button', { name: 'Back to editor' })).toBeTruthy()
  })

  it('keeps the editor behind it out of reach while open, and gives it back on close', async () => {
    const { unmount } = open()
    await screen.findByRole('heading', { level: 1, name: 'First trip' })
    const behind = screen.getByTestId('page-behind').parentElement!
    expect(behind.hasAttribute('inert')).toBe(true)
    unmount()
    expect(document.querySelector('[data-testid="full-screen-test"]')).toBeNull()
    expect(document.body.querySelector('[inert]')).toBeNull()
  })
})
