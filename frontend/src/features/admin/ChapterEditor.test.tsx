// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Provider } from 'react-redux'
import { createMemoryRouter, Link, RouterProvider } from 'react-router-dom'
import { WorldEditor } from './WorldEditor'
import { json, makeStore, noContent, problem, renderAdmin, route, stubFetch, ULID_A, ULID_B, type Handler } from './testSupport'
import type { AdminWorld } from './types'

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
  unlockAt: null,
  introText: null,
  outroText: null,
  musicUrl: null,
  published: true,
  momentCount: 1,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}
const MOMENT = {
  id: 'm1', mediaId: ULID_B, caption: 'First', note: null, happenedOn: null, place: null, sortOrder: 0,
  favourite: false, mimeType: 'image/jpeg', width: 10, height: 10, lqip: null, dominantColor: null, takenAt: null,
}
const worldPath = `/api/admin/worlds/${ULID_A}`
const momentsPath = `${worldPath}/moments`

function server(...first: Handler[]) {
  return stubFetch(
    ...first,
    route('GET', momentsPath, () => json([MOMENT])),
    route('PUT', momentsPath, () => noContent()),
    route('PUT', worldPath, () => json(WORLD)),
    route('POST', '/api/admin/worlds', () => json(WORLD, 201)),
    route('DELETE', worldPath, () => noContent()),
  )
}

const tab = (name: string) => screen.getByRole('tab', { name: new RegExp(`^${name}`) })
const open = (name: string) => fireEvent.click(tab(name))
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const value = (label: string) => (screen.getByLabelText(label) as HTMLInputElement).value
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

/** The editor inside a data router, as in the app: leaving can be blocked. */
function routed(world: AdminWorld | undefined = WORLD, path = `/admin/worlds/${ULID_A}`) {
  const page = (
    <>
      <Link to="/admin/library">Go to library</Link>
      <WorldEditor world={world} />
    </>
  )
  const router = createMemoryRouter(
    [
      { path: '/admin/worlds/new', element: <><Link to="/admin/library">Go to library</Link><WorldEditor key="new" /></> },
      { path: '/admin/worlds/:id', element: page },
      { path: '/admin/worlds', element: <p>All chapters</p> },
      { path: '/admin/library', element: <p>Library page</p> },
    ],
    { initialEntries: [path] },
  )
  render(
    <Provider store={makeStore()}>
      <RouterProvider router={router} />
    </Provider>,
  )
  return router
}

const unload = () => {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

describe('chapter editor sections', () => {
  it('has five sections, shows one at a time and keeps unsaved edits across switches', async () => {
    server()
    renderAdmin(<WorldEditor world={WORLD} />)
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Basics', 'Look', 'Story and music', 'Photos', 'Publish'])
    expect(tab('Basics').getAttribute('aria-selected')).toBe('true')
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1)
    type('Title', 'Changed title')
    open('Story and music')
    type('Intro text', 'Hello')
    open('Photos')
    fireEvent.change(await screen.findByLabelText('Caption (photo 1)'), { target: { value: 'Kept' } })
    open('Basics')
    expect(value('Title')).toBe('Changed title')
    expect(value('Intro text')).toBe('Hello')
    expect(value('Caption (photo 1)')).toBe('Kept')
  })

  it('moves between tabs with the arrow keys', () => {
    server()
    renderAdmin(<WorldEditor world={WORLD} />)
    fireEvent.keyDown(tab('Basics'), { key: 'ArrowRight' })
    expect(tab('Look').getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(tab('Look'))
    fireEvent.keyDown(tab('Look'), { key: 'End' })
    expect(tab('Publish').getAttribute('aria-selected')).toBe('true')
  })

  it('opens the section with a validation error when it is hidden, and marks its tab', () => {
    const calls = server()
    renderAdmin(<WorldEditor world={WORLD} />)
    open('Story and music')
    type('Intro text', 'x'.repeat(2001))
    open('Publish')
    press('Save chapter')
    expect(tab('Story and music').getAttribute('aria-selected')).toBe('true')
    expect(tab('Story and music').textContent).toContain('(1 problem)')
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
  })

  it('opens the section of a server field error, and lists errors that belong to no field', async () => {
    server(
      route('PUT', worldPath, () =>
        json({ type: 'urn:ourstory:problem:validation-failed', title: 'Bad', status: 400, errors: [{ field: 'themeAccent', message: 'bad colour' }, { field: 'mystery', message: 'odd value' }] }, 400),
      ),
    )
    renderAdmin(<WorldEditor world={WORLD} />)
    press('Save chapter')
    await screen.findByText('bad colour')
    await waitFor(() => expect(tab('Look').getAttribute('aria-selected')).toBe('true'))
    expect(screen.getByText(/mystery: odd value/)).toBeTruthy()
  })
})

describe('chapter editor save bar', () => {
  it('says when there are unsaved changes, and one save sends the chapter and the edited moments', async () => {
    const calls = server()
    renderAdmin(<WorldEditor world={WORLD} />)
    expect(screen.queryByText('Unsaved changes')).toBeNull()
    fireEvent.change(await screen.findByLabelText('Caption (photo 1)'), { target: { value: 'New caption' } })
    type('Title', 'New title')
    expect(screen.getByText('Unsaved changes')).toBeTruthy()
    press('Save chapter')
    await screen.findByText('Chapter saved.')
    expect(calls.filter((c) => c.method === 'PUT').map((c) => c.path)).toEqual([worldPath, momentsPath])
    expect(screen.queryByText('Unsaved changes')).toBeNull()
  })

  it('leaves untouched moments alone on save', async () => {
    const calls = server()
    renderAdmin(<WorldEditor world={WORLD} />)
    await screen.findByLabelText('Caption (photo 1)')
    press('Save chapter')
    await screen.findByText('Chapter saved.')
    expect(calls.some((c) => c.method === 'PUT' && c.path === momentsPath)).toBe(false)
  })

  it('a refused moment opens Photos and stays unsaved', async () => {
    server(
      route('PUT', momentsPath, () =>
        json({ type: 'urn:ourstory:problem:validation-failed', title: 'Bad', status: 400, errors: [{ field: 'moments[0].note', message: 'note too long' }] }, 400),
      ),
    )
    renderAdmin(<WorldEditor world={WORLD} />)
    fireEvent.change(await screen.findByLabelText('Note (photo 1)'), { target: { value: 'n' } })
    press('Save chapter')
    const message = await screen.findByText('note too long')
    await waitFor(() => expect(tab('Photos').getAttribute('aria-selected')).toBe('true'))
    expect(message.closest('details')!.open).toBe(true)
    expect(screen.queryByText('Chapter saved.')).toBeNull()
    expect(screen.getByText('Unsaved changes')).toBeTruthy()
  })

  it('keeps Delete out of the save bar, in Publish, and asks first', () => {
    const calls = server()
    renderAdmin(<WorldEditor world={WORLD} />)
    const bar = screen.getByTestId('save-bar')
    expect(within(bar).queryByRole('button', { name: /Delete/ })).toBeNull()
    open('Publish')
    press('Delete chapter')
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    expect(screen.getByRole('button', { name: 'Yes, delete (1 moments)' })).toBeTruthy()
  })
})

describe('chapter editor unsaved changes warning', () => {
  it('lets a clean editor be left', async () => {
    server()
    routed()
    expect(unload()).toBe(false)
    fireEvent.click(screen.getByRole('link', { name: 'Go to library' }))
    expect(await screen.findByText('Library page')).toBeTruthy()
  })

  it('warns on tab close, and holds in-app navigation until the owner decides', async () => {
    server()
    routed()
    type('Title', 'Changed')
    expect(unload()).toBe(true)
    fireEvent.click(screen.getByRole('link', { name: 'Go to library' }))
    const ask = await screen.findByRole('alertdialog')
    expect(screen.queryByText('Library page')).toBeNull()
    fireEvent.click(within(ask).getByRole('button', { name: 'Stay here' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(value('Title')).toBe('Changed')
    fireEvent.click(screen.getByRole('link', { name: 'Go to library' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }))
    expect(await screen.findByText('Library page')).toBeTruthy()
  })

  it('counts unsaved moments too', async () => {
    server()
    routed()
    fireEvent.change(await screen.findByLabelText('Caption (photo 1)'), { target: { value: 'Edited' } })
    await waitFor(() => expect(unload()).toBe(true))
  })

  it('does not warn after a save, a create or a delete', async () => {
    server()
    routed()
    type('Title', 'Changed')
    press('Save chapter')
    await screen.findByText('Chapter saved.')
    expect(unload()).toBe(false)
    type('Title', 'Changed again')
    open('Publish')
    press('Delete chapter')
    press('Yes, delete (1 moments)')
    expect(await screen.findByText('All chapters')).toBeTruthy()

    cleanup()
    const router = routed(undefined, '/admin/worlds/new')
    type('Title', 'Brand new')
    press('Create chapter')
    await waitFor(() => expect(router.state.location.pathname).toBe(`/admin/worlds/${ULID_A}`))
  })

  it('keeps the edits and the warning when a save fails', async () => {
    server(route('PUT', worldPath, () => problem('server-error', 500)))
    routed()
    type('Title', 'Changed')
    press('Save chapter')
    await screen.findByRole('alert')
    expect(unload()).toBe(true)
    expect(value('Title')).toBe('Changed')
  })
})
