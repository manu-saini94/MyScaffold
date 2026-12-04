// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { useRef } from 'react'
import { ParticleField } from './ambient/ParticleField'
import { setHidden, stubCanvas, stubIntersection } from './ambient/test-canvas'
import { SceneCursor } from './theme/cursor/SceneCursor'
import type { CursorId } from './theme/cursor/gate'

// Unmounting a layer must leave nothing running: no animation frame, no listener on the window, the document or the
// scope. Each spy below names the exact event and target a mounted layer subscribes to.

const COLOURS = { accent: '#fff', accent2: '#000', glow: '#f0f' }

let cancel: ReturnType<typeof vi.fn>
let disconnect: ReturnType<typeof vi.fn>

/** Event names removed from `target`, in order. */
function removals(target: EventTarget) {
  const spy = vi.spyOn(target, 'removeEventListener')
  return () => spy.mock.calls.map(([type]) => type)
}

beforeEach(() => {
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes('pointer: fine'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never
  stubCanvas()
  stubIntersection()
  disconnect = vi.fn()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect = disconnect
    },
  )
  setHidden(false)
  let frame = 0
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => ++frame))
  cancel = vi.fn()
  vi.stubGlobal('cancelAnimationFrame', cancel)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('unmount leaves nothing running', () => {
  it('ParticleField: cancels its frame and drops the resize, visibility and on-screen watchers', () => {
    const { unmount } = render(
      <div>
        <ParticleField preset="snow" colours={COLOURS} density={0.5} speed={1} params={{}} motion="medium" />
      </div>,
    )
    const fromWindow = removals(window)
    const fromDocument = removals(document)
    const cancelled = cancel.mock.calls.length

    unmount()

    expect(cancel.mock.calls.length).toBeGreaterThan(cancelled)
    expect(fromWindow()).toContain('resize')
    expect(fromDocument()).toContain('visibilitychange')
    expect(disconnect).toHaveBeenCalled()
  })

  function Scoped({ kind }: { kind: CursorId }) {
    const scope = useRef<HTMLDivElement>(null)
    return (
      <div ref={scope} data-testid="scope">
        <SceneCursor kind={kind} scope={scope} colours={COLOURS} />
      </div>
    )
  }

  it('glow cursor (Follower): cancels its frame and removes its pointer listeners from the scope', () => {
    const { getByTestId, unmount } = render(<Scoped kind="glow" />)
    const scope = getByTestId('scope')
    act(() => {
      fireEvent.pointerMove(scope, { pointerType: 'mouse', clientX: 40, clientY: 40 })
    })
    const fromScope = removals(scope)

    unmount()

    expect(cancel).toHaveBeenCalled()
    expect(fromScope()).toEqual(expect.arrayContaining(['pointermove', 'pointerleave']))
  })

  it('trail cursor (Trail): cancels its frame and removes the scope pointer and window resize listeners', () => {
    const { getByTestId, unmount } = render(<Scoped kind="trail-hearts" />)
    const scope = getByTestId('scope')
    act(() => {
      fireEvent.pointerMove(scope, { pointerType: 'mouse', clientX: 40, clientY: 40, timeStamp: 100 })
    })
    const fromScope = removals(scope)
    const fromWindow = removals(window)

    unmount()

    expect(cancel).toHaveBeenCalled()
    expect(fromScope()).toContain('pointermove')
    expect(fromWindow()).toContain('resize')
  })
})
