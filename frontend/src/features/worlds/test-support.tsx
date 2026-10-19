// Test-only helpers for the worlds journey tests. Never imported by app code.
import { vi } from 'vitest'
import { render, type RenderResult } from '@testing-library/react'
import type { ReactNode } from 'react'
import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import sessionReducer from '../session/sessionSlice'
import { api } from '../../services/api'
import { bootThemeLayers } from '../../themes/layers'
import type { JourneyWorld } from './worlds.config'
import { JOURNEY_WORLDS } from './worlds.config'

/** A config world without ambient (no canvas in jsdom); `source` only when given. */
export function testWorld(id: string, over: Partial<JourneyWorld> = {}): JourneyWorld {
  return { ...JOURNEY_WORLDS[0]!, id, title: `World ${id}`, ambient: 'none', source: undefined, ...over }
}

/** matchMedia stub: `reduced` answers prefers-reduced-motion. Boots the theme layers (light). */
export function setupDom(reduced = false) {
  localStorage.clear()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduced && query.includes('reduced-motion'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  bootThemeLayers()
}

export function renderWithStore(ui: ReactNode): RenderResult {
  const store = configureStore({
    reducer: { session: sessionReducer, [api.reducerPath]: api.reducer },
    middleware: (getDefault) => getDefault().concat(api.middleware),
  })
  // a wrapper (not a parent element) so `rerender` keeps the store and router
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>
      <MemoryRouter>{children}</MemoryRouter>
    </Provider>
  )
  return render(ui, { wrapper })
}

export interface Deferred {
  promise: Promise<void>
  resolve: () => void
}

export function deferred(): Deferred {
  let resolve = () => {}
  const promise = new Promise<void>((r) => {
    resolve = r
  })
  return { promise, resolve }
}
