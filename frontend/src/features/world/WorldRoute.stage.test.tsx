// @vitest-environment jsdom
import { useEffect } from 'react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import { LazyMotion, MotionGlobalConfig, domMax } from 'motion/react'
import { MemoryRouter, Route, Routes, useNavigate, type NavigateFunction } from 'react-router-dom'
import sessionReducer from '../session/sessionSlice'
import { api } from '../../services/api'
import { installDomStubs, json, openWorld } from './test-support'
import { sceneHeadingId } from '../scenes/sceneLayer'
import WorldRoute from './WorldRoute'

vi.mock('../../worlds/PolaroidTable/index', async () => ({
  default: (await import('../../worlds/_placeholder/PlaceholderLayout')).PlaceholderLayout,
}))

let navigate: NavigateFunction

function NavigateProbe() {
  const nav = useNavigate()
  useEffect(() => {
    navigate = nav
  }, [nav])
  return null
}

const WORLDS = {
  'our-firsts': openWorld({ nextSlug: 'second' }),
  second: openWorld({ slug: 'second', title: 'Second Chapter', nextSlug: null, transitionIn: 'shutter' }),
}

function open(path: string) {
  const store = configureStore({
    reducer: { session: sessionReducer, [api.reducerPath]: api.reducer },
    middleware: (gd) => gd().concat(api.middleware),
  })
  return render(
    <Provider store={store}>
      <LazyMotion features={domMax} strict>
        <MemoryRouter initialEntries={[path]}>
          <NavigateProbe />
          <Routes>
            <Route path="/" element={<p>launcher</p>} />
            <Route path="/world/:slug" element={<WorldRoute />} />
          </Routes>
        </MemoryRouter>
      </LazyMotion>
    </Provider>,
  )
}

const layers = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('[data-scene-layer]')].map((el) => el.dataset.sceneLayer)

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true
})
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false
})
beforeEach(() => {
  localStorage.clear()
  installDomStubs()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const slug = new URL(req.url).pathname.split('/').pop() ?? ''
      const world = WORLDS[slug as keyof typeof WORLDS]
      return world ? json(world) : json({ status: 404 }, 404)
    }),
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('WorldRoute on the chapter stage', () => {
  it('moves to the next chapter on one mounted frame, focuses its title, and goes back with the browser history', async () => {
    const { container } = open('/world/our-firsts')
    await screen.findByRole('heading', { name: 'Our Firsts' })
    const frame = container.querySelector('section[aria-labelledby]')!
    const plate = frame.querySelector(':scope > div[aria-hidden="true"]')
    expect(layers(container)).toEqual(['our-firsts'])
    expect(frame.getAttribute('aria-labelledby')).toBe(sceneHeadingId(0))
    expect(document.getElementById(sceneHeadingId(0))!.textContent).toBe('Our Firsts')

    await act(async () => {
      await navigate('/world/second', { state: { origin: { left: 10, top: 20, width: 100, height: 40 } } })
    })
    await waitFor(() => expect(layers(container)).toEqual(['second']))
    // the same frame: the route never remounted
    expect(container.querySelector('section[aria-labelledby]')).toBe(frame)
    // only the shared plate remounted, under the new chapter's layoutId: closing now shrinks into ITS orb
    expect(frame.querySelector(':scope > div[aria-hidden="true"]')).not.toBe(plate)
    // the frame is named by the settled chapter's heading, which has focus (so the live region stays quiet)
    const heading = document.getElementById(frame.getAttribute('aria-labelledby')!)!
    expect(heading.textContent).toBe('Second Chapter')
    expect(document.activeElement).toBe(heading)
    expect(container.querySelectorAll('[id^="world-title"]')).toHaveLength(1)
    expect(container.querySelector('[aria-live="polite"]')!.textContent).toBe('')

    await act(async () => {
      await navigate(-1)
    })
    await waitFor(() => expect(layers(container)).toEqual(['our-firsts']))
    expect(document.activeElement!.textContent).toBe('Our Firsts')
    expect(container.querySelectorAll('[data-transition-fx]')).toHaveLength(0)
  })

  it('an unknown next chapter still goes home', async () => {
    open('/world/our-firsts')
    await screen.findByRole('heading', { name: 'Our Firsts' })
    await act(async () => {
      await navigate('/world/nowhere')
    })
    await screen.findByText('launcher')
  })
})
