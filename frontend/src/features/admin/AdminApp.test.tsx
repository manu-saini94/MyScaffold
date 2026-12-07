// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import AdminApp from './AdminApp'
import { json, noContent, problem, renderAdmin, route, stubFetch } from './testSupport'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const mounted = (
  <Routes>
    <Route path="/admin/*" element={<AdminApp />} />
  </Routes>
)
const ME = { email: 'admin@example.com', name: 'Manu', admin: true, pickerConnected: false }

describe('AdminApp sign-in states', () => {
  it('401 offers the Google sign-in link', async () => {
    stubFetch(route('GET', '/api/admin/me', () => problem('unauthorized', 401)))
    renderAdmin(mounted)
    const link = await screen.findByRole('link', { name: 'Sign in with Google' })
    expect(link.getAttribute('href')).toBe('/oauth2/authorization/google?from=admin')
    expect(screen.queryByText(/viewing as a guest/i)).toBeNull()
  })

  // the server never keeps a session for a non-admin Google account, so a 403 here is always a viewer (guest) session
  it('403 (a viewer session) offers the same Google sign-in with a guest note, never "not the admin"', async () => {
    stubFetch(route('GET', '/api/admin/me', () => problem('forbidden', 403)))
    renderAdmin(mounted)
    const link = await screen.findByRole('link', { name: 'Sign in with Google' })
    expect(link.getAttribute('href')).toBe('/oauth2/authorization/google?from=admin')
    expect(screen.getByText("You're viewing as a guest.")).toBeTruthy()
    expect(screen.queryByText(/not allowed/i)).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Not the admin' })).toBeNull()
    expect(screen.queryByRole('navigation', { name: 'Admin sections' })).toBeNull()
  })

  it('an expired session on an admin call says so and falls back to the sign-in state', async () => {
    let signedIn = true
    stubFetch(
      route('GET', '/api/admin/me', () => (signedIn ? json(ME) : problem('unauthorized', 401))),
      route('GET', '/api/admin/settings', () =>
        json({ appTitle: 'T', tagline: '', specialDate: '', herName: '', myName: '', easterEggNicknames: [], heroMediaIds: [], unlockQuestion: null, unlockAnswersConfigured: 0 }),
      ),
      route('PUT', '/api/admin/settings', () => {
        signedIn = false
        return new Response(null, { status: 401 })
      }),
    )
    renderAdmin(mounted, '/admin/settings')
    fireEvent.click(await screen.findByRole('button', { name: 'Save settings' }))
    expect(await screen.findByText('Your session expired.')).toBeTruthy()
    expect(await screen.findByRole('link', { name: 'Sign in with Google' })).toBeTruthy()
  })

  it.each([
    ['204', () => noContent()],
    ['302 redirect', () => new Response(null, { status: 302, headers: { location: '/' } })],
  ])('Sign out posts /logout with the CSRF header and shows the signed-out state (%s)', async (_name, respond) => {
    let signedIn = true
    const calls = stubFetch(
      route('GET', '/api/admin/me', () => (signedIn ? json(ME) : problem('unauthorized', 401))),
      route('POST', '/logout', () => {
        signedIn = false
        return respond()
      }),
    )
    renderAdmin(mounted)
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('link', { name: 'Sign in with Google' })).toBeTruthy()
    const logout = calls.find((c) => c.path === '/logout')!
    expect(logout.method).toBe('POST')
    expect(logout.headers.get('X-XSRF-TOKEN')).toBe('test-token')
  })

  it('a signed-in admin sees the sections and lands on Import', async () => {
    stubFetch(route('GET', '/api/admin/me', () => json(ME)))
    renderAdmin(mounted)
    expect(await screen.findByRole('heading', { name: 'Import from Google Photos' })).toBeTruthy()
    for (const name of ['Import', 'Library', 'Chapters', 'Themes', 'Layouts', 'Letters', 'Settings', 'Playground'])
      expect(screen.getByRole('link', { name })).toBeTruthy()
    // "Chapters" is the label only: the address stays /admin/worlds
    expect(screen.getByRole('link', { name: 'Chapters' }).getAttribute('href')).toBe('/admin/worlds')
    expect(screen.getByRole('link', { name: 'Playground' }).getAttribute('href')).toBe('/playground')
    expect(screen.queryByRole('link', { name: 'Worlds' })).toBeNull()
    // the admin keeps the plain faces (Admin.module.scss resets the font tokens under this scope)
    expect(screen.getByRole('navigation', { name: 'Admin sections' }).closest('[data-font-scope="plain"]')).not.toBeNull()
  })

  it.each([
    ['Content', ['Import', 'Library', 'Chapters', 'Letters']],
    ['Look', ['Themes', 'Layouts', 'Playground']],
    ['System', ['Settings']],
  ])('the sidebar groups %s', async (group, names) => {
    stubFetch(route('GET', '/api/admin/me', () => json(ME)))
    renderAdmin(mounted)
    const links = within(await screen.findByRole('group', { name: group })).getAllByRole('link')
    expect(links.map((l) => l.textContent)).toEqual(names)
  })

  it('offers a View site link to the home page', async () => {
    stubFetch(route('GET', '/api/admin/me', () => json(ME)))
    renderAdmin(mounted)
    expect((await screen.findByRole('link', { name: 'View site' })).getAttribute('href')).toBe('/')
  })

  it('the phone menu toggle opens the sidebar and following a link closes it', async () => {
    stubFetch(route('GET', '/api/admin/me', () => json(ME)))
    renderAdmin(mounted)
    const toggle = await screen.findByRole('button', { name: 'Menu' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(document.getElementById(toggle.getAttribute('aria-controls')!)).not.toBeNull()
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(screen.getByRole('link', { name: 'Settings' }))
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })

  it('Escape closes the phone menu and returns focus to the toggle', async () => {
    stubFetch(route('GET', '/api/admin/me', () => json(ME)))
    renderAdmin(mounted)
    const toggle = await screen.findByRole('button', { name: 'Menu' })
    fireEvent.click(toggle)
    fireEvent.keyDown(screen.getByRole('link', { name: 'Themes' }), { key: 'Escape' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(toggle)
  })

  it('the sign-in state is in the plain font scope too', async () => {
    stubFetch(route('GET', '/api/admin/me', () => problem('unauthorized', 401)))
    renderAdmin(mounted)
    const link = await screen.findByRole('link', { name: 'Sign in with Google' })
    expect(link.closest('[data-font-scope="plain"]')).not.toBeNull()
  })
})
