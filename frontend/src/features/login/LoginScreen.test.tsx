// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import { LazyMotion, domMax } from 'motion/react'
import { MemoryRouter } from 'react-router-dom'
import { api } from '../../services/api'
import sessionReducer from '../session/sessionSlice'
import type { AuthStatus } from '../../types/api'
import { LoginScreen } from './LoginScreen'

const SIGNED_OUT: AuthStatus = { signedIn: false, name: null, admin: false, questionRequired: true, questionPassed: false }
const PENDING: AuthStatus = { signedIn: true, name: 'Sample', admin: false, questionRequired: true, questionPassed: false }
const QUESTION = 'What is the sample question?'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

function stubServer(status: AuthStatus) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname
      if (path === '/api/auth/status') return json(status)
      if (path === '/api/auth/question') return json({ question: QUESTION })
      return json({ status: 404 }, 404)
    }),
  )
}

function renderAt(path = '/login') {
  const store = configureStore({
    reducer: { session: sessionReducer, [api.reducerPath]: api.reducer },
    middleware: (gd) => gd().concat(api.middleware),
  })
  render(
    <Provider store={store}>
      <LazyMotion features={domMax} strict>
        <MemoryRouter initialEntries={[path]}>
          <LoginScreen />
        </MemoryRouter>
      </LazyMotion>
    </Provider>,
  )
}

beforeEach(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('LoginScreen', () => {
  it('signed out: one Google sign-in button that starts the server login, and no question', async () => {
    stubServer(SIGNED_OUT)
    renderAt()
    const button = await screen.findByRole('link', { name: 'Sign in with Google' })
    expect(button.getAttribute('href')).toBe('/oauth2/authorization/google')
    expect(screen.getAllByRole('link', { name: /sign in/i })).toHaveLength(1)
    expect(screen.queryByLabelText('Your answer')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('?error: says the Google sign-in did not finish and still offers the button', async () => {
    stubServer(SIGNED_OUT)
    renderAt('/login?error')
    expect((await screen.findByRole('alert')).textContent).toMatch(/did not finish/)
    expect(screen.getByRole('link', { name: 'Sign in with Google' })).toBeTruthy()
  })

  it('?switch: the button asks Google for the account chooser', async () => {
    stubServer(SIGNED_OUT)
    renderAt('/login?switch')
    const button = await screen.findByRole('link', { name: 'Sign in with Google' })
    expect(button.getAttribute('href')).toBe('/oauth2/authorization/google?switch')
  })

  it('signed in with the question pending: the same screen asks the shared question', async () => {
    stubServer(PENDING)
    renderAt()
    expect(await screen.findByText(QUESTION)).toBeTruthy()
    expect(screen.getByLabelText('Your answer')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Sign in with Google' })).toBeNull()
  })
})
