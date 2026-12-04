// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { api } from '../../services/api'
import { experienceApi } from '../../services/experienceApi'
import type { AuthStatus } from '../../types/api'
import sessionReducer, { chooseProfile, isUnlocked, statusResolved, unlocked } from './sessionSlice'
import { SessionGate } from './SessionGate'

const SIGNED_OUT: AuthStatus = { signedIn: false, name: null, admin: false, questionRequired: true, questionPassed: false }
const PENDING: AuthStatus = { signedIn: true, name: 'Sample', admin: false, questionRequired: true, questionPassed: false }
const PASSED: AuthStatus = { ...PENDING, questionPassed: true }
const NO_QUESTION: AuthStatus = { ...PENDING, questionRequired: false }
const ADMIN: AuthStatus = { signedIn: true, name: 'Owner', admin: true, questionRequired: false, questionPassed: false }

function makeStore() {
  return configureStore({
    reducer: { session: sessionReducer, [api.reducerPath]: api.reducer },
    middleware: (gd) => gd().concat(api.middleware),
  })
}

function renderAt(path: string, store = makeStore()) {
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="/login"
            element={
              <SessionGate route="login">
                <p>login screen</p>
              </SessionGate>
            }
          />
          <Route
            path="/"
            element={
              <SessionGate route="app">
                <p>launcher</p>
              </SessionGate>
            }
          />
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
  return store
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

function stubStatus(result: AuthStatus | 'error') {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => (result === 'error' ? new Response(null, { status: 500 }) : json(result))),
  )
}

beforeEach(() => sessionStorage.clear())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('isUnlocked', () => {
  it('needs a Google sign-in, then the question unless it is off or the user is the admin', () => {
    expect(isUnlocked(SIGNED_OUT)).toBe(false)
    expect(isUnlocked({ ...SIGNED_OUT, questionPassed: true })).toBe(false)
    expect(isUnlocked(PENDING)).toBe(false)
    expect(isUnlocked(PASSED)).toBe(true)
    expect(isUnlocked(NO_QUESTION)).toBe(true)
    expect(isUnlocked(ADMIN)).toBe(true)
  })
})

describe('SessionGate', () => {
  it('renders nothing while the status is unknown', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})))
    renderAt('/')
    expect(screen.queryByText('launcher')).toBeNull()
    expect(screen.queryByText('login screen')).toBeNull()
  })

  it('signed out: the app redirects to /login', async () => {
    stubStatus(SIGNED_OUT)
    renderAt('/')
    expect(await screen.findByText('login screen')).toBeTruthy()
  })

  it('signed out: /login shows the login screen', async () => {
    stubStatus(SIGNED_OUT)
    renderAt('/login')
    expect(await screen.findByText('login screen')).toBeTruthy()
  })

  it('question pending: the app redirects to /login, which shows the question step', async () => {
    stubStatus(PENDING)
    renderAt('/')
    expect(await screen.findByText('login screen')).toBeTruthy()
  })

  it('question passed: the app renders the launcher, with no profile step', async () => {
    stubStatus(PASSED)
    renderAt('/')
    expect(await screen.findByText('launcher')).toBeTruthy()
  })

  it('question switched off: a signed-in viewer goes straight in', async () => {
    stubStatus(NO_QUESTION)
    renderAt('/')
    expect(await screen.findByText('launcher')).toBeTruthy()
  })

  it('the admin never sees the question', async () => {
    stubStatus(ADMIN)
    renderAt('/')
    expect(await screen.findByText('launcher')).toBeTruthy()
  })

  it('already unlocked: /login redirects home', async () => {
    stubStatus(PASSED)
    renderAt('/login')
    expect(await screen.findByText('launcher')).toBeTruthy()
  })

  it('answering while on /login keeps the screen so its bloom can finish', async () => {
    stubStatus(PENDING)
    const store = renderAt('/login')
    expect(await screen.findByText('login screen')).toBeTruthy()
    act(() => {
      store.dispatch(unlocked())
    })
    expect(screen.getByText('login screen')).toBeTruthy()
    expect(screen.queryByText('launcher')).toBeNull()
  })

  it('a server that says locked wipes a stale profile', async () => {
    stubStatus(SIGNED_OUT)
    const store = makeStore()
    store.dispatch(chooseProfile('her'))
    store.dispatch(statusResolved(true))
    renderAt('/login', store)
    await waitFor(() => expect(store.getState().session).toEqual({ status: 'locked', profile: null }))
  })

  it('offers a retry when the status call fails', async () => {
    stubStatus('error')
    renderAt('/')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy()
  })

  it('an untyped 403 on a viewer GET (question switched on meanwhile) sends the viewer back to /login', async () => {
    let statusNow: AuthStatus = NO_QUESTION
    vi.stubGlobal(
      'fetch',
      vi.fn(async (req: Request) => {
        const p = new URL(req.url).pathname
        if (p === '/api/auth/status') return json(statusNow)
        return new Response(null, { status: 403 }) // Spring's bare access-denied, not a typed Problem
      }),
    )
    const store = makeStore()
    renderAt('/', store)
    expect(await screen.findByText('launcher')).toBeTruthy()

    statusNow = PENDING // the admin switched the question on
    await store.dispatch(experienceApi.endpoints.getExperience.initiate())
    expect(store.getState().session.status).toBe('locked')
    expect(Object.keys(store.getState().api.queries).some((k) => k.startsWith('getExperience'))).toBe(false)

    cleanup()
    renderAt('/', store)
    expect(await screen.findByText('login screen')).toBeTruthy()
  })

  it('a typed 403 Problem on a viewer GET is a real refusal, not a lost session', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (req: Request) => {
        const p = new URL(req.url).pathname
        if (p === '/api/auth/status') return json(PASSED)
        return json({ type: 'urn:ourstory:problem:forbidden', title: 'Forbidden', status: 403 }, 403)
      }),
    )
    const store = makeStore()
    renderAt('/', store)
    expect(await screen.findByText('launcher')).toBeTruthy()
    await store.dispatch(experienceApi.endpoints.getExperience.initiate())
    expect(store.getState().session.status).toBe('unlocked')
  })

  it('after a viewer 401 the cached unlocked status cannot bring the session back', async () => {
    let statusNow: AuthStatus = PASSED
    vi.stubGlobal(
      'fetch',
      vi.fn(async (req: Request) => {
        const p = new URL(req.url).pathname
        if (p === '/api/auth/status') return json(statusNow)
        return json({ status: 401 }, 401)
      }),
    )
    const store = makeStore()
    renderAt('/', store)
    expect(await screen.findByText('launcher')).toBeTruthy()
    expect(store.getState().session.status).toBe('unlocked')

    statusNow = SIGNED_OUT // the server ended the session
    await store.dispatch(experienceApi.endpoints.getExperience.initiate())
    expect(store.getState().session.status).toBe('locked')
    expect(Object.keys(store.getState().api.queries).some((k) => k.startsWith('getExperience'))).toBe(false)

    cleanup()
    renderAt('/login', store)
    expect(await screen.findByText('login screen')).toBeTruthy()
    expect(store.getState().session.status).toBe('locked')
    expect(Object.keys(store.getState().api.queries).some((k) => k.startsWith('getExperience'))).toBe(false)
  })
})
