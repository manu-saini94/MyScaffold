// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { installDomStubs, moment, showAll } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import SplitStory, { READING_BAND } from './index'
import { SPLIT_STORY_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** An IntersectionObserver stub that lets a test say which steps are in the reading band. */
function stubReadingBand() {
  const bands: { cb: IntersectionObserverCallback; els: Element[] }[] = []
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      entry: { cb: IntersectionObserverCallback; els: Element[] }
      constructor(cb: IntersectionObserverCallback, opts?: IntersectionObserverInit) {
        this.entry = { cb, els: [] }
        if (opts?.rootMargin === READING_BAND) bands.push(this.entry)
      }
      observe(el: Element) {
        this.entry.els.push(el)
      }
      unobserve() {}
      disconnect() {}
    },
  )
  return (step: number) =>
    act(() => {
      for (const b of bands) {
        const el = b.els.find((e) => (e as HTMLElement).dataset.step === String(step))!
        b.cb([{ target: el, isIntersecting: true } as unknown as IntersectionObserverEntry], {} as IntersectionObserver)
      }
    })
}

const activeStep = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-step][data-active]')?.dataset.step

describe('split story layout', () => {
  it('the step in the reading band is the one pinned beside the story', () => {
    const read = stubReadingBand()
    const { container } = renderLayout(SplitStory, moments(4), SPLIT_STORY_DEFAULTS)
    expect(activeStep(container)).toBe('0')
    read(2)
    expect(activeStep(container)).toBe('2')
    // the pinned photo (out of the Tab order) shows that step
    const pinned = screen.getAllByRole('button', { name: 'Open Moment 3' }).filter((b) => b.tabIndex === -1)
    expect(pinned).toHaveLength(1)
  })

  it('reads with an IntersectionObserver alone: no scroll handler anywhere', () => {
    const add = vi.spyOn(EventTarget.prototype, 'addEventListener')
    const { container } = renderLayout(SplitStory, moments(3), SPLIT_STORY_DEFAULTS)
    // React's own delegated listener on its root container aside, nobody listens to scroll
    const ours = add.mock.calls.filter(([type], i) => type === 'scroll' && add.mock.contexts[i] !== container)
    expect(ours).toEqual([])
  })

  it('each step is a button: one Tab stop, the arrows step, focus pins its photo, a press opens it', () => {
    const { container, onOpenPhoto } = renderLayout(SplitStory, moments(4), SPLIT_STORY_DEFAULTS)
    focusOn(screen.getAllByRole('button', { name: 'Open Moment 1' }).find((b) => b.tabIndex === 0)!)
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(focusedName()).toBe('Open Moment 2')
    expect(activeStep(container)).toBe('1')
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(1)
  })

  it('the date, place and note are announced with the step: its accessible description', () => {
    const story = [{ ...moment(1), happenedOn: '2021-07-14', place: 'Sample place', note: 'A sample note' }, moment(2)]
    renderLayout(SplitStory, story, SPLIT_STORY_DEFAULTS)
    const step = screen.getByRole('button', { name: 'Open Moment 1', description: /Sample place/ })
    expect(step.tabIndex).toBe(0)
    expect(screen.getByRole('button', { name: 'Open Moment 1', description: /A sample note/ })).toBe(step)
  })

  it('a moment with a place but no date still announces its place', () => {
    renderLayout(SplitStory, [{ ...moment(1), place: 'Sample harbour' }, moment(2)], SPLIT_STORY_DEFAULTS)
    expect(screen.getByRole('button', { name: 'Open Moment 1', description: 'Sample harbour' })).toBeTruthy()
    expect(screen.getByText('Sample harbour')).toBeTruthy()
  })

  it('lets go of its observer when it goes away', () => {
    const disconnect = vi.fn()
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(_: IntersectionObserverCallback, private opts?: IntersectionObserverInit) {}
        observe() {}
        unobserve() {}
        disconnect() {
          if (this.opts?.rootMargin === READING_BAND) disconnect()
        }
      },
    )
    const { unmount } = renderLayout(SplitStory, moments(3), SPLIT_STORY_DEFAULTS)
    expect(disconnect).not.toHaveBeenCalled()
    unmount()
    expect(disconnect).toHaveBeenCalledTimes(1)
  })

  it('the photo side and its share of the width come from the params', () => {
    const { container } = renderLayout(SplitStory, moments(2), { ...SPLIT_STORY_DEFAULTS, imageSide: 'right', ratio: 0.4 })
    const root = container.firstElementChild as HTMLElement
    expect(root.dataset.side).toBe('right')
    expect(root.style.getPropertyValue('--split-ratio')).toBe('0.4')
  })

  it('finishes once at the end of the story', () => {
    const { onFinished } = renderLayout(SplitStory, moments(2), SPLIT_STORY_DEFAULTS)
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('under reduced motion the pinned photo changes at once', () => {
    preferReducedMotion()
    const read = stubReadingBand()
    const { container } = renderLayout(SplitStory, moments(3), SPLIT_STORY_DEFAULTS)
    read(1)
    expect(container.querySelector('[data-reduced]')).not.toBeNull()
    expect(screen.getAllByRole('button', { name: /^Open Moment/ }).filter((b) => b.tabIndex === -1).map((b) => b.getAttribute('aria-label'))).toContain(
      'Open Moment 2',
    )
  })

  it('an empty chapter finishes at once', () => {
    expect(renderLayout(SplitStory, [], SPLIT_STORY_DEFAULTS).onFinished).toHaveBeenCalledTimes(1)
  })
})
