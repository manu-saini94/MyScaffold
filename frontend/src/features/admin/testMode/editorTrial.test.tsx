// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { LazyMotion, MotionGlobalConfig, domMax } from 'motion/react'
import { Provider } from 'react-redux'
import { createMemoryRouter, Link, Route, RouterProvider, Routes } from 'react-router-dom'
import { bootThemeLayers } from '../../../themes/layers'
import { sceneThemeSchema } from '../../scenes/theme/schema'
import { installDomStubs } from '../../world/test-support'
import { LayoutEditor } from '../LayoutEditor'
import { LayoutsPage } from '../LayoutsPage'
import { ThemeEditor } from '../ThemeEditor'
import { ThemesPage } from '../ThemesPage'
import { json, makeStore, problem, renderAdmin, route, stubFetch, ULID_A } from '../testSupport'
import type { AdminLayout, AdminTheme, AdminWorld } from '../types'
import { WorldEditor } from '../WorldEditor'
import { readTestDraft } from './testDraftStore'
import { parseKeptChapter, parseKeptLayout, parseKeptTheme } from './keptDrafts'

vi.mock('../../../worlds/PolaroidTable/index', async () => ({
  default: (await import('../../../worlds/_placeholder/PlaceholderLayout')).PlaceholderLayout,
}))

const AURORA = sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(process.cwd(), '../backend/src/main/resources/scenes/themes/aurora-night.json'), 'utf8'))).definition
const WORLD: AdminWorld = {
  id: ULID_A, slug: 'first-trip', title: 'First trip', subtitle: null, tagline: null, layout: 'POLAROID_TABLE', coverMediaId: null, themeAccent: null,
  sortOrder: 0, unlockAt: null, introText: null, outroText: null, musicUrl: null, published: true, momentCount: 0,
  createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
}
const theme = (over: Partial<AdminTheme>): AdminTheme => ({
  id: 'ours', name: 'Ours', builtIn: false, basedOn: 'aurora-night', definition: AURORA, usedBy: [], createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', contrastWarnings: [], ...over,
})
const layout = (over: Partial<AdminLayout>): AdminLayout => ({
  id: 'masonry', name: 'Masonry', builtIn: true, basedOn: null, definition: { layout: 'masonry' }, usedBy: [], createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', ...over,
})

const worldPath = `/api/admin/worlds/${ULID_A}`
const LIBRARY = { items: [], page: 0, size: 12, total: 0 }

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

function chapterServer(...first: Parameters<typeof stubFetch>) {
  return stubFetch(
    ...first,
    route('PUT', worldPath, () => json(WORLD)),
    route('GET', '/api/admin/worlds', () => json([WORLD])),
    route('GET', `${worldPath}/moments`, () => json([])),
    route('GET', '/api/admin/themes', () => json([])),
    route('GET', '/api/admin/layouts', () => json([])),
    route('GET', '/api/admin/videos', () => json([])),
    route('GET', '/api/admin/media', () => json(LIBRARY)),
  )
}

const mount = (ui: React.ReactElement, path = '/admin') =>
  renderAdmin(
    <LazyMotion features={domMax} strict>
      {ui}
    </LazyMotion>,
    path,
  )
const title = () => (screen.getByLabelText('Title') as HTMLInputElement).value
const retitle = (value: string) => fireEvent.change(screen.getByLabelText('Title'), { target: { value } })
const tryIt = () => fireEvent.click(screen.getByRole('button', { name: 'Try it full screen' }))
const overlay = () => screen.queryByTestId('full-screen-test')
const inDrawer = (name: string) => within(screen.getByRole('complementary', { name: 'Test controls' })).getByRole('button', { name })
const keptChapter = () => readTestDraft('chapter', ULID_A, parseKeptChapter)
/** A browser reload: the tab keeps its storage as it was, and no React cleanup gets to change it. */
function reload(view: { unmount: () => void }) {
  const kept = Array.from({ length: sessionStorage.length }, (_, i) => sessionStorage.key(i)!).map((key) => [key, sessionStorage.getItem(key)!] as const)
  view.unmount()
  sessionStorage.clear()
  for (const [key, value] of kept) sessionStorage.setItem(key, value)
}

describe('chapter editor: full-screen test', () => {
  it('tests the unsaved draft, keeps it for the tab, and saves nothing until Apply', async () => {
    const calls = chapterServer()
    mount(<WorldEditor world={WORLD} />)
    retitle('Edited title')
    tryIt()
    expect(await screen.findByRole('heading', { level: 1, name: 'Edited title' })).toBeTruthy()
    expect(keptChapter()).toMatchObject({ value: { title: 'Edited title' }, open: true })
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    fireEvent.click(inDrawer('Back to editor'))
    expect(overlay()).toBeNull()
    expect(title()).toBe('Edited title')
    expect(keptChapter()).toMatchObject({ value: { title: 'Edited title' }, open: false })
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
  })

  it('comes back as it was when the editor opens again in the same tab, even with the test open', async () => {
    chapterServer()
    const first = mount(<WorldEditor world={WORLD} />)
    retitle('Kept edit')
    tryIt()
    await screen.findByRole('heading', { level: 1, name: 'Kept edit' })
    reload(first)

    mount(<WorldEditor world={WORLD} />)
    expect(title()).toBe('Kept edit')
    expect(await screen.findByTestId('full-screen-test')).toBeTruthy()
    expect(screen.getByText('Unsaved changes')).toBeTruthy()
  })

  it('Discard throws the draft away: the saved chapter returns and nothing is kept', async () => {
    const calls = chapterServer()
    mount(<WorldEditor world={WORLD} />)
    retitle('Not wanted')
    tryIt()
    await screen.findByRole('heading', { level: 1, name: 'Not wanted' })
    fireEvent.click(inDrawer('Discard changes'))
    fireEvent.click(inDrawer('Yes, discard'))
    expect(overlay()).toBeNull()
    expect(title()).toBe('First trip')
    expect(keptChapter()).toBeNull()
    expect(screen.queryByText('Unsaved changes')).toBeNull()
    expect(calls.some((c) => c.method !== 'GET')).toBe(false)
  })

  it('Apply saves the draft and clears what the tab kept', async () => {
    const calls = chapterServer()
    mount(<WorldEditor world={WORLD} />)
    retitle('Applied title')
    tryIt()
    await screen.findByRole('heading', { level: 1, name: 'Applied title' })
    fireEvent.click(inDrawer('Apply: save this chapter'))
    expect(overlay()).toBeNull()
    await screen.findByText('Chapter saved.')
    const put = calls.find((c) => c.method === 'PUT' && c.path === worldPath)!
    expect(put.body).toMatchObject({ title: 'Applied title' })
    expect(keptChapter()).toBeNull()
  })

  it('a chapter with a problem returns to the editor on Apply, with the problem shown', async () => {
    const calls = chapterServer()
    mount(<WorldEditor world={WORLD} />)
    retitle('')
    tryIt()
    fireEvent.click(inDrawer('Apply: save this chapter'))
    expect(overlay()).toBeNull()
    expect(await screen.findByText('Title is required.')).toBeTruthy()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
  })

  it('a new chapter is tested before it exists, and creating it forgets the kept draft', async () => {
    const calls = chapterServer(route('POST', '/api/admin/worlds', () => json(WORLD, 201)))
    mount(<WorldEditor />)
    retitle('Brand new')
    tryIt()
    expect(await screen.findByRole('heading', { level: 1, name: 'Brand new' })).toBeTruthy()
    expect(readTestDraft('chapter', 'new', parseKeptChapter)).not.toBeNull()
    fireEvent.click(inDrawer('Apply: create this chapter'))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
    await waitFor(() => expect(readTestDraft('chapter', 'new', parseKeptChapter)).toBeNull())
  })

  it('leaves nothing kept when the draft is never changed', async () => {
    chapterServer()
    mount(<WorldEditor world={WORLD} />)
    await screen.findByLabelText('Title')
    expect(keptChapter()).toBeNull()
  })

  it('keeps nothing from an editor the test was never opened from: plain edits behave as they always did', async () => {
    chapterServer()
    const first = mount(<WorldEditor world={WORLD} />)
    retitle('Plain edit')
    first.unmount()
    expect(keptChapter()).toBeNull()
    mount(<WorldEditor world={WORLD} />)
    expect(title()).toBe('First trip')
  })
})

describe('theme editor: full-screen test', () => {
  it('keeps an edited draft for the tab, and Discard returns the saved theme', async () => {
    const saved = theme({})
    chapterServer(route('PUT', '/api/admin/themes/ours', () => json(saved)))
    const first = mount(<ThemeEditor theme={saved} />)
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ours, edited' } })
    tryIt()
    expect(await screen.findByRole('complementary', { name: 'Test controls' })).toBeTruthy()
    expect(readTestDraft('theme', 'ours', parseKeptTheme)).toMatchObject({ value: { name: 'Ours, edited' }, open: true })
    reload(first)

    mount(<ThemeEditor theme={saved} />)
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Ours, edited')
    await screen.findByTestId('full-screen-test')
    fireEvent.click(inDrawer('Discard changes'))
    fireEvent.click(inDrawer('Yes, discard'))
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Ours')
    expect(readTestDraft('theme', 'ours', parseKeptTheme)).toBeNull()
  }, 20_000)

  it('Apply saves the theme under test', async () => {
    const saved = theme({})
    const calls = chapterServer(route('PUT', '/api/admin/themes/ours', () => json(saved)))
    mount(<ThemeEditor theme={saved} />)
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ours, applied' } })
    tryIt()
    await screen.findByTestId('full-screen-test')
    fireEvent.click(inDrawer('Apply: save this theme'))
    // Apply is the editor's own save: back in the editor, where the contrast question (if the engine adjusts colours) shows
    expect(overlay()).toBeNull()
    await waitFor(() => expect(screen.queryByRole('alertdialog') ?? calls.find((c) => c.method === 'PUT')).toBeTruthy())
    const ask = screen.queryByRole('alertdialog')
    if (ask) fireEvent.click(within(ask).getByRole('button', { name: 'Save anyway' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === '/api/admin/themes/ours')).toBe(true))
    expect(calls.find((c) => c.method === 'PUT')!.body).toMatchObject({ name: 'Ours, applied' })
  })
})

describe('built-in themes and layouts: copied only on Apply', () => {
  const BUILT_IN = theme({ id: 'aurora-night', name: 'Aurora Night', builtIn: true, basedOn: null })

  it('a built-in theme is tried as it is, and Back or Discard copies nothing', async () => {
    const calls = chapterServer(route('GET', '/api/admin/themes/aurora-night', () => json(BUILT_IN)))
    mount(
      <Routes>
        <Route path="/admin/themes/*" element={<ThemesPage />} />
      </Routes>,
      '/admin/themes/aurora-night',
    )
    await screen.findByText(/Built-in themes are read-only/)
    tryIt()
    await screen.findByTestId('full-screen-test')
    fireEvent.click(inDrawer('Back to editor'))
    expect(overlay()).toBeNull()
    tryIt()
    await screen.findByTestId('full-screen-test')
    fireEvent.click(inDrawer('Discard changes'))
    fireEvent.click(inDrawer('Yes, discard'))
    expect(overlay()).toBeNull()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('Apply makes the editable copy of a built-in theme', async () => {
    const copy = theme({ id: 'aurora-night-copy', name: 'Aurora Night (copy)' })
    const calls = chapterServer(
      route('GET', '/api/admin/themes/aurora-night', () => json(BUILT_IN)),
      route('POST', '/api/admin/themes/aurora-night/duplicate', () => json(copy, 201)),
    )
    mount(
      <Routes>
        <Route path="/admin/themes/*" element={<ThemesPage />} />
      </Routes>,
      '/admin/themes/aurora-night',
    )
    await screen.findByText(/Built-in themes are read-only/)
    tryIt()
    await screen.findByTestId('full-screen-test')
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
    fireEvent.click(inDrawer('Apply: make my copy'))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/api/admin/themes/aurora-night/duplicate')).toBe(true))
    expect(await screen.findByRole('link', { name: 'Edit Aurora Night (copy)' })).toBeTruthy()
  })

  it('Apply makes the editable copy of a built-in layout', async () => {
    const built = layout({})
    const copy = layout({ id: 'masonry-copy', name: 'Masonry (copy)', builtIn: false, basedOn: 'masonry' })
    const calls = chapterServer(
      route('GET', '/api/admin/layouts/masonry', () => json(built)),
      route('POST', '/api/admin/layouts/masonry/duplicate', () => json(copy, 201)),
    )
    mount(
      <Routes>
        <Route path="/admin/layouts/*" element={<LayoutsPage />} />
      </Routes>,
      '/admin/layouts/masonry',
    )
    await screen.findByText(/Built-in layouts are read-only/)
    tryIt()
    await screen.findByTestId('full-screen-test')
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
    fireEvent.click(inDrawer('Apply: make my copy'))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/api/admin/layouts/masonry/duplicate')).toBe(true))
  })
})

const RESTORED = /unsaved draft from earlier in this tab was restored/
const DISCARDED = /older unsaved draft was discarded because the saved version changed/
const nameField = () => screen.getByLabelText('Name') as HTMLInputElement
const rename = (value: string) => fireEvent.change(nameField(), { target: { value } })
const OWN_LAYOUT = layout({ id: 'wall', name: 'Wall', builtIn: false, basedOn: 'masonry', definition: { layout: 'masonry', mobileFallback: 'film-strip' } })

/** Edits, opens the test once (so the tab keeps the draft), closes it, and leaves the editor. */
async function keepDraft(ui: React.ReactElement, edit: () => void) {
  const view = mount(ui)
  edit()
  tryIt()
  await screen.findByTestId('full-screen-test')
  fireEvent.click(inDrawer('Back to editor'))
  view.unmount()
}

describe('a kept draft and newer saved data', () => {
  it('a theme draft is dropped, with a notice, when the saved theme changed since', async () => {
    chapterServer()
    await keepDraft(<ThemeEditor theme={theme({})} />, () => rename('Mine, unsaved'))
    mount(<ThemeEditor theme={theme({ name: 'Renamed elsewhere' })} />)
    expect(nameField().value).toBe('Renamed elsewhere')
    expect(screen.getByText(DISCARDED)).toBeTruthy()
    expect(readTestDraft('theme', 'ours', parseKeptTheme)).toBeNull()
  }, 20_000)

  it('a layout draft is dropped, with a notice, when the saved layout changed since', async () => {
    chapterServer()
    await keepDraft(<LayoutEditor layout={OWN_LAYOUT} />, () => rename('Mine, unsaved'))
    mount(<LayoutEditor layout={{ ...OWN_LAYOUT, definition: { layout: 'masonry' } }} />)
    expect(nameField().value).toBe('Wall')
    expect(screen.getByText(DISCARDED)).toBeTruthy()
    expect(readTestDraft('layout', 'wall', parseKeptLayout)).toBeNull()
  }, 20_000)

  it('a chapter draft is dropped, with a notice, when the saved chapter changed since', async () => {
    chapterServer()
    await keepDraft(<WorldEditor world={WORLD} />, () => retitle('Mine, unsaved'))
    mount(<WorldEditor world={{ ...WORLD, title: 'Renamed elsewhere' }} />)
    expect(title()).toBe('Renamed elsewhere')
    expect(screen.getByText(DISCARDED)).toBeTruthy()
    expect(keptChapter()).toBeNull()
  })

  it('an untouched draft, kept only because the test was open, never overrides newer data', async () => {
    chapterServer()
    const first = mount(<WorldEditor world={WORLD} />)
    tryIt()
    await screen.findByTestId('full-screen-test')
    reload(first)
    mount(<WorldEditor world={{ ...WORLD, title: 'Renamed elsewhere' }} />)
    expect(title()).toBe('Renamed elsewhere')
    expect(screen.queryByText('Unsaved changes')).toBeNull()
    expect(screen.queryByText(DISCARDED)).toBeNull()
    expect(screen.queryByText(RESTORED)).toBeNull()
  })

  it('an entry with no baseline is stale', () => {
    chapterServer()
    sessionStorage.setItem('our-story-test-draft:theme:ours', JSON.stringify({ value: { name: 'From before', definition: AURORA }, open: false }))
    mount(<ThemeEditor theme={theme({})} />)
    expect(nameField().value).toBe('Ours')
    expect(screen.getByText(DISCARDED)).toBeTruthy()
  })

  it.each([
    ['theme', () => <ThemeEditor theme={theme({})} />, () => rename('Mine, unsaved')],
    ['layout', () => <LayoutEditor layout={OWN_LAYOUT} />, () => rename('Mine, unsaved')],
    ['chapter', () => <WorldEditor world={WORLD} />, () => retitle('Mine, unsaved')],
  ] as const)('the %s editor says when it restored a draft', async (_kind, editor, edit) => {
    chapterServer()
    await keepDraft(editor(), edit)
    mount(editor())
    expect(screen.getByText(RESTORED)).toBeTruthy()
    expect(screen.queryByText(DISCARDED)).toBeNull()
  }, 20_000)
})

/** The server's own writing of a definition: other key order, nulls left out. */
const rewritten = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(rewritten)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== null)
      .reverse()
      .map(([k, v]) => [k, rewritten(v)]),
  )
}

/** A layout or theme behind its real page: the PUT rewrites it, and the refetch returns what was stored. */
function sceneServer<S extends AdminTheme | AdminLayout>(base: '/api/admin/themes' | '/api/admin/layouts', initial: S, hold?: Promise<void>) {
  let stored = initial
  return chapterServer(
    route('GET', `${base}/${initial.id}`, () => json(stored)),
    route('PUT', `${base}/${initial.id}`, (call) => {
      const body = call.body as { name: string; definition: S['definition'] }
      stored = { ...stored, name: body.name.trim(), definition: rewritten(body.definition) as S['definition'] }
      const answer = json(stored)
      // fetch is async, so a promise of the response is answered when it settles
      return hold ? (hold.then(() => answer) as unknown as Response) : answer
    }),
  )
}

const layoutPage = () =>
  mount(
    <Routes>
      <Route path="/admin/layouts/*" element={<LayoutsPage />} />
    </Routes>,
    '/admin/layouts/wall',
  )

describe('after a save, the draft is what the server stored', () => {
  const keptLayout = () => readTestDraft('layout', 'wall', parseKeptLayout)

  it('a layout applied from the test is clean though the server omits the null', async () => {
    const calls = sceneServer('/api/admin/layouts', OWN_LAYOUT)
    layoutPage()
    await screen.findByLabelText('Name')
    fireEvent.change(screen.getByLabelText('Mobile fallback'), { target: { value: '' } })
    rename('Wall, applied')
    tryIt()
    await screen.findByTestId('full-screen-test')
    fireEvent.click(inDrawer('Apply: save this layout'))
    await screen.findByText('Layout saved.')
    expect(calls.find((c) => c.method === 'PUT')!.body).toMatchObject({ definition: { mobileFallback: null } })
    await waitFor(() => expect(keptLayout()).toBeNull())
  }, 20_000)

  it('a theme saved with its keys reordered is clean', async () => {
    sceneServer('/api/admin/themes', theme({}))
    mount(
      <Routes>
        <Route path="/admin/themes/*" element={<ThemesPage />} />
      </Routes>,
      '/admin/themes/ours',
    )
    await screen.findByLabelText('Name')
    tryIt()
    await screen.findByTestId('full-screen-test')
    fireEvent.click(inDrawer('Back to editor'))
    rename('Ours, saved')
    // the definition has to change: an unchanged one keeps its old object (and key order) in the query cache
    fireEvent.change(screen.getByLabelText('Motion'), { target: { value: AURORA.motion === 'low' ? 'high' : 'low' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save theme' }))
    const ask = screen.queryByRole('alertdialog')
    if (ask) fireEvent.click(within(ask).getByRole('button', { name: 'Save anyway' }))
    await waitFor(() => expect(screen.getByTestId('theme-save-status').textContent).toContain('Theme saved.'))
    await waitFor(() => expect(readTestDraft('theme', 'ours', parseKeptTheme)).toBeNull())
  }, 20_000)

  it('takes the saved name as the draft', async () => {
    sceneServer('/api/admin/layouts', OWN_LAYOUT)
    layoutPage()
    await screen.findByLabelText('Name')
    rename('  Wall, trimmed  ')
    fireEvent.click(screen.getByRole('button', { name: 'Save layout' }))
    await screen.findByText('Layout saved.')
    await waitFor(() => expect(nameField().value).toBe('Wall, trimmed'))
  })

  it('edits made while the save was in flight stay, and stay kept', async () => {
    let release = () => {}
    const calls = sceneServer('/api/admin/layouts', OWN_LAYOUT, new Promise<void>((done) => (release = done)))
    layoutPage()
    await screen.findByLabelText('Name')
    rename('Sent')
    tryIt()
    await screen.findByTestId('full-screen-test')
    fireEvent.click(inDrawer('Apply: save this layout'))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true))
    rename('Typed meanwhile')
    fireEvent.change(screen.getByLabelText('Mobile fallback'), { target: { value: '' } })
    release()
    await screen.findByText('Layout saved.')
    expect(nameField().value).toBe('Typed meanwhile')
    expect((screen.getByLabelText('Mobile fallback') as HTMLSelectElement).value).toBe('')
    expect(keptLayout()).toMatchObject({ value: { name: 'Typed meanwhile' } })
  }, 20_000)
})

/** The editors inside a data router with a page behind them, so Back is the browser's own. */
function history(start: string) {
  const link = <Link to="/admin/library">Go to library</Link>
  const router = createMemoryRouter(
    [
      { path: '/admin/library', element: <p>Library page</p> },
      { path: '/admin/worlds/new', element: <>{link}<WorldEditor key="new" /></> },
      { path: '/admin/worlds/:id', element: <>{link}<WorldEditor world={WORLD} /></> },
      { path: '/admin/themes/ours', element: <ThemeEditor theme={theme({})} /> },
    ],
    { initialEntries: ['/admin/library', start], initialIndex: 1 },
  )
  render(
    <Provider store={makeStore()}>
      <LazyMotion features={domMax} strict>
        <RouterProvider router={router} />
      </LazyMotion>
    </Provider>,
  )
  return router
}

describe('browser Back during a test', () => {
  it('in a chapter with unsaved changes closes the test and stays on the editor', async () => {
    chapterServer()
    const router = history(`/admin/worlds/${ULID_A}`)
    retitle('Unsaved')
    tryIt()
    await screen.findByTestId('full-screen-test')
    await router.navigate(-1)
    await waitFor(() => expect(overlay()).toBeNull())
    expect(router.state.location.pathname).toBe(`/admin/worlds/${ULID_A}`)
    expect(title()).toBe('Unsaved')
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(document.querySelector('[inert]')).toBeNull()
    // the next Back, with the test closed, asks as it always did
    await router.navigate(-1)
    expect(await screen.findByRole('alertdialog', { name: 'Unsaved changes' })).toBeTruthy()
  })

  it('opening the test while the question is up keeps the test open', async () => {
    chapterServer()
    history(`/admin/worlds/${ULID_A}`)
    retitle('Unsaved')
    fireEvent.click(screen.getByRole('link', { name: 'Go to library' }))
    await screen.findByRole('alertdialog', { name: 'Unsaved changes' })
    tryIt()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(await screen.findByRole('heading', { level: 1, name: 'Unsaved' })).toBeTruthy()
    expect(overlay()).toBeTruthy()
  })

  it('from the theme editor does not reopen the test on a later in-app visit', async () => {
    chapterServer()
    const router = history('/admin/themes/ours')
    rename('Unsaved')
    tryIt()
    await screen.findByTestId('full-screen-test')
    await router.navigate(-1)
    await screen.findByText('Library page')
    await router.navigate('/admin/themes/ours')
    await screen.findByLabelText('Name')
    expect(overlay()).toBeNull()
    expect(nameField().value).toBe('Unsaved')
  }, 20_000)
})

describe('Leave without saving discards the kept draft', () => {
  it.each([
    ['saved', `/admin/worlds/${ULID_A}`, ULID_A, 'First trip'],
    ['new', '/admin/worlds/new', 'new', ''],
  ] as const)('for a %s chapter', async (_which, path, id, before) => {
    chapterServer()
    const router = history(path)
    retitle('Thrown away')
    tryIt()
    await screen.findByTestId('full-screen-test')
    fireEvent.click(inDrawer('Back to editor'))
    expect(readTestDraft('chapter', id, parseKeptChapter)).not.toBeNull()
    fireEvent.click(screen.getByRole('link', { name: 'Go to library' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }))
    await screen.findByText('Library page')
    expect(readTestDraft('chapter', id, parseKeptChapter)).toBeNull()
    await router.navigate(path)
    await screen.findByLabelText('Title')
    expect(title()).toBe(before)
  })
})

describe('a test that cannot load', () => {
  it.each(['worlds', 'themes', 'layouts'])('says so when the %s request fails, with Retry and a way back', async (which) => {
    let broken = true
    chapterServer(route('GET', `/api/admin/${which}`, () => (broken ? problem('internal', 500) : json(which === 'worlds' ? [WORLD] : []))))
    mount(<WorldEditor world={WORLD} />)
    tryIt()
    const alert = await screen.findByRole('alert')
    expect(screen.queryByText('Opening the test...')).toBeNull()
    broken = false
    fireEvent.click(within(overlay()!).getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'First trip' })).toBeTruthy()
    expect(alert.isConnected).toBe(false)
  })

  it('goes back to the editor from the error', async () => {
    chapterServer(route('GET', '/api/admin/themes', () => problem('internal', 500)))
    mount(<WorldEditor world={WORLD} />)
    tryIt()
    const failed = await screen.findByTestId('test-load-error')
    fireEvent.click(within(failed).getByRole('button', { name: 'Back to editor' }))
    expect(overlay()).toBeNull()
  })
})
