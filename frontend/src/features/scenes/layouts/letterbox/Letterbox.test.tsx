// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { installDomStubs } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import { moment } from '../../../world/test-support'
import Letterbox, { graphemes, TYPE_CAP_MS, TYPE_MS } from './index'
import { LETTERBOX_DEFAULTS } from './params'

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
/** Each letter schedules the next after it renders: one act per letter. */
const typeLetters = (n: number) => {
  for (let k = 0; k < n; k++) wait(TYPE_MS)
}
const reel = () => screen.getByRole('region', { name: 'Photos' })
/** The typed part of the subtitle: its text before the hidden, untyped rest. */
function typed(container: HTMLElement): string {
  const subtitle = container.querySelector('p[aria-hidden="true"]')!
  const rest = subtitle.querySelector('span')?.textContent ?? ''
  return (subtitle.textContent ?? '').slice(0, (subtitle.textContent ?? '').length - rest.length)
}

describe('letterbox layout', () => {
  it('types the subtitle one letter at a time', () => {
    const { container } = renderLayout(Letterbox, moments(2), LETTERBOX_DEFAULTS)
    expect(typed(container)).toBe('')
    typeLetters(3)
    expect(typed(container)).toBe('Mom')
    typeLetters(20)
    expect(typed(container)).toBe('Moment 1')
  })

  it('pausing shows the whole subtitle at once: nothing moves while paused', () => {
    const { container } = renderLayout(Letterbox, moments(2), LETTERBOX_DEFAULTS)
    typeLetters(2)
    expect(typed(container)).toBe('Mo')
    fireEvent.click(screen.getByRole('button', { name: 'Pause slideshow' }))
    expect(typed(container)).toBe('Moment 1')
  })

  it('behind the lightbox the subtitle is whole too', () => {
    const { container } = renderLayout(Letterbox, moments(2), LETTERBOX_DEFAULTS, true)
    expect(typed(container)).toBe('Moment 1')
  })

  it('a long subtitle types for TYPE_CAP_MS at most, then shows the rest at once', () => {
    const long = 'A sample caption that goes on and on. '.repeat(14).trim()
    const { container } = renderLayout(Letterbox, [{ ...moment(1), caption: long }, moment(2)], { ...LETTERBOX_DEFAULTS, autoplay: false })
    typeLetters(Math.floor(TYPE_CAP_MS / TYPE_MS) - 1)
    expect(typed(container).length).toBeLessThan(long.length)
    typeLetters(1)
    expect(typed(container)).toBe(long)
  })

  it('types by grapheme: a joined emoji arrives whole', () => {
    const family = '\u{1F469}\u200D\u2764\uFE0F\u200D\u{1F468}'
    expect(graphemes(`${family} us`)).toEqual([family, ' ', 'u', 's'])
    const { container } = renderLayout(Letterbox, [{ ...moment(1), caption: `${family} us` }, moment(2)], { ...LETTERBOX_DEFAULTS, autoplay: false })
    typeLetters(1)
    expect(typed(container)).toBe(family)
  })

  it('plays on every intervalMs with a pause button, and finishes once on the last still', () => {
    const { onFinished } = renderLayout(Letterbox, moments(3), LETTERBOX_DEFAULTS)
    wait(6000)
    expect(counter()).toBe('2 of 3')
    fireEvent.click(screen.getByRole('button', { name: 'Pause slideshow' }))
    wait(12000)
    expect(counter()).toBe('2 of 3')
    fireEvent.click(screen.getByRole('button', { name: 'Pause slideshow' }))
    wait(6000)
    expect(counter()).toBe('3 of 3')
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('holds behind the lightbox (the shell pauses it)', () => {
    const { setPaused } = renderLayout(Letterbox, moments(3), LETTERBOX_DEFAULTS, true)
    wait(20000)
    expect(counter()).toBe('1 of 3')
    setPaused(false)
    wait(6000)
    expect(counter()).toBe('2 of 3')
  })

  it('Left/Right step through; a press on the still opens it', () => {
    const { onOpenPhoto } = renderLayout(Letterbox, moments(3), { ...LETTERBOX_DEFAULTS, autoplay: false })
    fireEvent.keyDown(reel(), { key: 'ArrowRight' })
    expect(counter()).toBe('2 of 3')
    fireEvent.click(screen.getByRole('button', { name: 'Open Moment 2' }))
    expect(onOpenPhoto).toHaveBeenCalledWith(1)
    expect(screen.queryByRole('button', { name: 'Pause slideshow' })).toBeNull()
  })

  it('the keyboard focus follows the still when an arrow changes it', () => {
    renderLayout(Letterbox, moments(3), { ...LETTERBOX_DEFAULTS, autoplay: false })
    focusOn(screen.getByRole('button', { name: 'Open Moment 1' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe('Open Moment 2')
    expect(screen.getByText('2 of 3').getAttribute('aria-live')).toBe('polite')
  })

  it('mounts one still, eagerly, at its own size', () => {
    renderLayout(Letterbox, moments(6), LETTERBOX_DEFAULTS)
    const imgs = screen.getAllByRole('img') as HTMLImageElement[]
    expect(imgs).toHaveLength(1)
    expect(imgs[0]!.getAttribute('loading')).toBe('eager')
    expect(imgs[0]!.getAttribute('height')).toBe('900')
  })

  it('under reduced motion: no autoplay, no pause button, the whole subtitle at once', () => {
    preferReducedMotion()
    const { container } = renderLayout(Letterbox, moments(3), LETTERBOX_DEFAULTS)
    expect(typed(container)).toBe('Moment 1')
    wait(30000)
    expect(counter()).toBe('1 of 3')
    expect(screen.queryByRole('button', { name: 'Pause slideshow' })).toBeNull()
  })

  it('an empty chapter finishes at once', () => {
    expect(renderLayout(Letterbox, [], LETTERBOX_DEFAULTS).onFinished).toHaveBeenCalledTimes(1)
  })
})
