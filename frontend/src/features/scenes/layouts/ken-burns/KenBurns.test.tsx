// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { installDomStubs } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import KenBurns, { panFor } from './index'
import { KEN_BURNS_DEFAULTS } from './params'

beforeEach(() => {
  installDomStubs()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})
afterEach(() => {
  vi.useRealTimers()
  cleanup()
  vi.unstubAllGlobals()
})

const counter = () => screen.getByText(/ of \d+$/).textContent
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const slideshow = () => screen.getByRole('region', { name: 'Photos' })

describe('ken burns pan', () => {
  it('zoom 1 holds the photo still; the default follows the story pan; more zoom moves further', () => {
    expect(panFor('m1', 1)).toEqual({ s0: 1, s1: 1, x0: 0, y0: 0, x1: 0, y1: 0 })
    const base = panFor('m1', 1.15)
    const more = panFor('m1', 1.3)
    expect(Math.max(base.s0, base.s1)).toBeGreaterThan(1.1)
    expect(Math.max(more.s0, more.s1) - 1).toBeCloseTo((Math.max(base.s0, base.s1) - 1) * 2, 2)
  })
})

describe('ken burns layout', () => {
  it('plays on by itself every intervalMs, and finishes once on the last photo', () => {
    const { onFinished } = renderLayout(KenBurns, moments(3), KEN_BURNS_DEFAULTS)
    expect(counter()).toBe('1 of 3')
    wait(6999)
    expect(counter()).toBe('1 of 3')
    wait(1)
    expect(counter()).toBe('2 of 3')
    expect(onFinished).not.toHaveBeenCalled()
    wait(7000)
    expect(counter()).toBe('3 of 3')
    wait(14000)
    expect(counter()).toBe('3 of 3') // it stops on the last photo
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('holds while the pointer is over it, and the pause button stops it', () => {
    renderLayout(KenBurns, moments(3), KEN_BURNS_DEFAULTS)
    fireEvent.pointerEnter(slideshow())
    wait(8000)
    expect(counter()).toBe('1 of 3')
    fireEvent.pointerLeave(slideshow())
    fireEvent.click(screen.getByRole('button', { name: 'Pause slideshow' }))
    wait(8000)
    expect(counter()).toBe('1 of 3')
    expect(screen.getByRole('button', { name: 'Pause slideshow' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('nothing advances while the shell has it paused (the lightbox is open)', () => {
    const { setPaused } = renderLayout(KenBurns, moments(3), KEN_BURNS_DEFAULTS, true)
    wait(20000)
    expect(counter()).toBe('1 of 3')
    setPaused(false)
    wait(7000)
    expect(counter()).toBe('2 of 3')
  })

  it('the arrow keys and buttons step through; a press on the photo opens it', () => {
    const { onOpenPhoto, onFinished } = renderLayout(KenBurns, moments(3), { ...KEN_BURNS_DEFAULTS, autoplay: false })
    fireEvent.keyDown(slideshow(), { key: 'ArrowRight' })
    expect(counter()).toBe('2 of 3')
    fireEvent.click(screen.getByRole('button', { name: 'Open Moment 2' }))
    expect(onOpenPhoto).toHaveBeenCalledWith(1)
    fireEvent.click(screen.getByRole('button', { name: 'Next photo' }))
    expect(counter()).toBe('3 of 3')
    expect(onFinished).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Next photo' }).getAttribute('aria-disabled')).toBe('true')
    fireEvent.keyDown(slideshow(), { key: 'Home' })
    expect(counter()).toBe('1 of 3')
    expect(screen.queryByRole('button', { name: 'Pause slideshow' })).toBeNull() // nothing to pause without autoplay
  })

  it('the keyboard focus follows the photo when an arrow changes it, and the autoplay hold lets go when focus leaves', () => {
    renderLayout(KenBurns, moments(3), KEN_BURNS_DEFAULTS)
    focusOn(screen.getByRole('button', { name: 'Open Moment 1' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe('Open Moment 2')
    wait(8000)
    expect(counter()).toBe('2 of 3') // held while the focus is on it
    act(() => (document.activeElement as HTMLElement).blur())
    wait(7000)
    expect(counter()).toBe('3 of 3')
  })

  it('a key that changes nothing does not pull the focus back later, when autoplay moves on', () => {
    renderLayout(KenBurns, moments(3), KEN_BURNS_DEFAULTS)
    const outside = document.body.appendChild(document.createElement('button'))
    focusOn(screen.getByRole('button', { name: 'Open Moment 1' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' }) // already the first: nothing to do
    expect(counter()).toBe('1 of 3')
    focusOn(outside)
    wait(7000)
    expect(counter()).toBe('2 of 3')
    expect(document.activeElement).toBe(outside)
    outside.remove()
  })

  it('a control that reaches the end keeps the focus (it is aria-disabled, not disabled)', () => {
    renderLayout(KenBurns, moments(2), { ...KEN_BURNS_DEFAULTS, autoplay: false })
    const next = screen.getByRole('button', { name: 'Next photo' })
    focusOn(next)
    fireEvent.click(next)
    expect(counter()).toBe('2 of 2')
    expect(document.activeElement).toBe(next)
    expect(next.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(next)
    expect(counter()).toBe('2 of 2')
  })

  it('the counter is announced only when the viewer is stepping, not on every autoplay change', () => {
    renderLayout(KenBurns, moments(3), KEN_BURNS_DEFAULTS)
    expect(screen.getByText('1 of 3').getAttribute('aria-live')).toBe('off')
    fireEvent.click(screen.getByRole('button', { name: 'Pause slideshow' }))
    expect(screen.getByText('1 of 3').getAttribute('aria-live')).toBe('polite')
  })

  it('mounts the photo on show only (plus the one leaving), loaded eagerly at its own size', () => {
    renderLayout(KenBurns, moments(5), KEN_BURNS_DEFAULTS)
    const imgs = screen.getAllByRole('img') as HTMLImageElement[]
    expect(imgs).toHaveLength(1)
    expect(imgs[0]!.getAttribute('width')).toBe('1200')
    expect(imgs[0]!.getAttribute('loading')).toBe('eager')
  })

  it('under reduced motion: a still photo, no autoplay, stepped by hand', () => {
    preferReducedMotion()
    const { container } = renderLayout(KenBurns, moments(3), KEN_BURNS_DEFAULTS)
    wait(30000)
    expect(counter()).toBe('1 of 3')
    expect(screen.queryByRole('button', { name: 'Pause slideshow' })).toBeNull()
    expect(container.querySelector('[style*="--kb-s0"]')).toBeNull()
    expect(container.querySelector('[data-reduced]')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Next photo' }))
    expect(counter()).toBe('2 of 3')
  })

  it('an empty chapter finishes at once', () => {
    const { onFinished } = renderLayout(KenBurns, [], KEN_BURNS_DEFAULTS)
    expect(onFinished).toHaveBeenCalledTimes(1)
  })
})
