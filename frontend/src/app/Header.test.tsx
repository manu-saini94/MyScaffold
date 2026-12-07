// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor } from '@testing-library/react'
import { json, renderAdmin, route, stubFetch } from '../features/admin/testSupport'
import { authApi } from '../services/authApi'
import { bootThemeLayers } from '../themes/layers'
import { Header } from './Header'

beforeEach(() => {
  localStorage.clear()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  bootThemeLayers()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function renderSignedIn(admin: boolean) {
  stubFetch(route('GET', '/api/auth/status', () => json({ signedIn: true, admin, unlocked: true, name: 'Someone' })))
  const { store } = renderAdmin(<Header />, '/')
  // the same cache entry the header reads, so "no link" is asserted after the answer arrived
  await waitFor(() => expect(authApi.endpoints.getAuthStatus.select()(store.getState()).isSuccess).toBe(true))
}

describe('Header', () => {
  it('gives the admin a link to the admin', async () => {
    await renderSignedIn(true)
    expect((await screen.findByRole('link', { name: 'Admin' })).getAttribute('href')).toBe('/admin')
  })

  it('shows a viewer no admin link', async () => {
    await renderSignedIn(false)
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy()
  })
})
