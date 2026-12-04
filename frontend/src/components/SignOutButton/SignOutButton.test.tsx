// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { noContent, renderAdmin, route, stubFetch } from '../../features/admin/testSupport'
import { unlocked } from '../../features/session/sessionSlice'
import { SignOutButton } from './SignOutButton'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('SignOutButton', () => {
  it('is one icon-only button named "Sign out", with no visible text', () => {
    stubFetch()
    renderAdmin(<SignOutButton />, '/')
    const button = screen.getByRole('button', { name: 'Sign out' })
    expect(button.textContent).toBe('')
    expect(button.querySelector('svg')).not.toBeNull()
  })

  it('posts /logout with the CSRF header, then locks the session', async () => {
    const calls = stubFetch(route('POST', '/logout', () => noContent()))
    const { store } = renderAdmin(<SignOutButton />, '/')
    store.dispatch(unlocked())
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    await waitFor(() => expect(store.getState().session.status).toBe('locked'))
    const logout = calls.find((c) => c.path === '/logout')!
    expect(logout.method).toBe('POST')
    expect(logout.headers.get('X-XSRF-TOKEN')).toBe('test-token')
  })

  it('keeps the session when the server refuses the sign-out', async () => {
    const calls = stubFetch(route('POST', '/logout', () => new Response(null, { status: 500 })))
    const { store } = renderAdmin(<SignOutButton />, '/')
    store.dispatch(unlocked())
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    await waitFor(() => expect(calls.some((c) => c.path === '/logout')).toBe(true))
    await waitFor(() => expect((screen.getByRole('button', { name: 'Sign out' }) as HTMLButtonElement).disabled).toBe(false))
    expect(store.getState().session.status).toBe('unlocked')
  })
})
