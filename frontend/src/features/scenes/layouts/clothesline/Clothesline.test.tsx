// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { LazyMotion, domMax } from 'motion/react'
import { installDomStubs, openWorld, showAll } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import Clothesline, { hangDrop, hangLook, lineSize } from './index'
import { CLOTHESLINE_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const lines = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-playing]')!

describe('clothesline maths', () => {
  it('a photo hangs lower toward the middle of its line, following the sag', () => {
    expect(hangDrop(0, 4, 24)).toBeCloseTo(4 * 24 * 0.125 * 0.875)
    expect(hangDrop(1, 4, 24)).toBeCloseTo(4 * 24 * 0.375 * 0.625)
    expect(hangDrop(1, 4, 24)).toBeGreaterThan(hangDrop(0, 4, 24))
    expect(hangDrop(0, 4, 24)).toBeCloseTo(hangDrop(3, 4, 24))
    expect(hangDrop(0, 1, 24)).toBe(24)
  })

  it('each photo sways within the swing param, at its own pace, the same way every visit', () => {
    for (const id of ['m1', 'm2', 'm3']) {
      const look = hangLook(id, 3)
      expect(Math.abs(look.swing)).toBeGreaterThan(0)
      expect(Math.abs(look.swing)).toBeLessThanOrEqual(3)
      expect(look.seconds).toBeGreaterThanOrEqual(4)
      expect(look.seconds).toBeLessThanOrEqual(7)
      expect(hangLook(id, 3)).toEqual(look)
    }
    expect(hangLook('m1', 0).swing).toBe(0)
  })

  it('a phone hangs two photos on a line, a wide screen perLine', () => {
    expect(lineSize(4, false)).toBe(4)
    expect(lineSize(4, true)).toBe(2)
    expect(lineSize(1, true)).toBe(1)
  })
})

describe('clothesline layout', () => {
  it('hangs perLine photos on each string, each with a peg', () => {
    const { container } = renderLayout(Clothesline, moments(6), CLOTHESLINE_DEFAULTS)
    expect(container.querySelectorAll('[data-line]')).toHaveLength(2)
    expect(container.querySelectorAll('[data-line] svg')).toHaveLength(2)
    expect(container.querySelectorAll('[class*="peg"]')).toHaveLength(6)
    expect(screen.getByText('Moment 3')).toBeTruthy()
  })

  it('sways until paused by its button, and holds while hovered', () => {
    const { container } = renderLayout(Clothesline, moments(4), CLOTHESLINE_DEFAULTS)
    expect(lines(container).dataset.playing).toBe('true')
    fireEvent.pointerEnter(lines(container))
    expect(lines(container).dataset.playing).toBe('false')
    fireEvent.pointerLeave(lines(container))
    expect(lines(container).dataset.playing).toBe('true')
    const pause = screen.getByRole('button', { name: 'Pause the swaying' })
    fireEvent.click(pause)
    expect(pause.getAttribute('aria-pressed')).toBe('true')
    expect(lines(container).dataset.playing).toBe('false')
  })

  it('holds while the keyboard is on a photo, and plays again once the focus leaves the strings', () => {
    const { container } = renderLayout(Clothesline, moments(4), CLOTHESLINE_DEFAULTS)
    const card = screen.getByRole('button', { name: 'Open Moment 2' })
    fireEvent.focus(card)
    expect(lines(container).dataset.playing).toBe('false')
    // moving between photos keeps it held
    fireEvent.blur(card, { relatedTarget: screen.getByRole('button', { name: 'Open Moment 3' }) })
    expect(lines(container).dataset.playing).toBe('false')
    fireEvent.blur(card, { relatedTarget: document.body })
    expect(lines(container).dataset.playing).toBe('true')
  })

  it('a string off screen holds its photos still; it sways again once it scrolls into view', () => {
    const { container } = renderLayout(Clothesline, moments(8), CLOTHESLINE_DEFAULTS)
    const strings = [...container.querySelectorAll<HTMLElement>('[data-line]')]
    expect(strings.map((l) => l.hasAttribute('data-on-screen'))).toEqual([false, false])
    showAll()
    expect(strings.map((l) => l.hasAttribute('data-on-screen'))).toEqual([true, true])
    const css = readFileSync(resolve(process.cwd(), 'src/features/scenes/layouts/clothesline/Clothesline.module.scss'), 'utf8')
    expect(css).toMatch(/\.line:not\(\[data-on-screen\]\) \.sway \{\s*animation-play-state: paused;/)
  })

  it('strings rebuilt with new photos are the ones observed', () => {
    const observed = new Set<Element>()
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe(el: Element) {
          observed.add(el)
        }
        unobserve() {}
        disconnect() {
          observed.clear()
        }
      },
    )
    const view = renderLayout(Clothesline, moments(8), CLOTHESLINE_DEFAULTS)
    const fresh = moments(8).map((m) => ({ ...m, id: `${m.id}-new` }))
    view.rerender(
      <LazyMotion features={domMax} strict>
        <Clothesline world={openWorld({ moments: fresh })} params={CLOTHESLINE_DEFAULTS} onFinished={view.onFinished} onOpenPhoto={view.onOpenPhoto} />
      </LazyMotion>,
    )
    const strings = [...view.container.querySelectorAll('[data-line]')]
    expect(strings).toHaveLength(2)
    expect(strings.every((s) => observed.has(s))).toBe(true)
  })

  it('a phone-wide screen hangs two to a string; a touch screen that is wide keeps perLine', () => {
    const only = (match: string) =>
      (window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: query === match, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
    only('(pointer: coarse)')
    const tablet = renderLayout(Clothesline, moments(8), CLOTHESLINE_DEFAULTS)
    expect(tablet.container.querySelectorAll('[data-line]')).toHaveLength(2)
    cleanup()
    only('(max-width: 600px)')
    const phone = renderLayout(Clothesline, moments(8), CLOTHESLINE_DEFAULTS)
    expect(phone.container.querySelectorAll('[data-line]')).toHaveLength(4)
  })

  it('holds while a photo is open (the lightbox)', () => {
    const { container, setPaused } = renderLayout(Clothesline, moments(4), CLOTHESLINE_DEFAULTS, true)
    expect(lines(container).dataset.playing).toBe('false')
    setPaused(false)
    expect(lines(container).dataset.playing).toBe('true')
  })

  it('is one Tab stop: Left and Right step, Up and Down change line, Enter opens', () => {
    const { onOpenPhoto } = renderLayout(Clothesline, moments(7), CLOTHESLINE_DEFAULTS)
    expect(screen.getAllByRole('button', { name: /^Open/ }).filter((b) => b.tabIndex === 0)).toHaveLength(1)
    focusOn(screen.getByRole('button', { name: 'Open Moment 2' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe('Open Moment 3')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(focusedName()).toBe('Open Moment 7')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
    expect(focusedName()).toBe('Open Moment 3')
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(2)
  })

  it('Up on the first string and Down on the last do nothing; a shorter string below takes its nearest photo', () => {
    renderLayout(Clothesline, moments(7), CLOTHESLINE_DEFAULTS)
    focusOn(screen.getByRole('button', { name: 'Open Moment 2' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
    expect(focusedName()).toBe('Open Moment 2')
    // strings of 1-4 and 5-7: Down from 4 goes to the end of the shorter string under it
    focusOn(screen.getByRole('button', { name: 'Open Moment 4' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(focusedName()).toBe('Open Moment 7')
    focusOn(screen.getByRole('button', { name: 'Open Moment 6' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(focusedName()).toBe('Open Moment 6')
  })

  it('reduced motion, or swing 0: the photos hang still and there is nothing to pause', () => {
    preferReducedMotion()
    const still = renderLayout(Clothesline, moments(4), CLOTHESLINE_DEFAULTS)
    expect(lines(still.container).hasAttribute('data-moving')).toBe(false)
    expect(screen.queryByRole('button', { name: 'Pause the swaying' })).toBeNull()
    cleanup()
    installDomStubs()
    const calm = renderLayout(Clothesline, moments(4), { ...CLOTHESLINE_DEFAULTS, swing: 0 })
    expect(lines(calm.container).hasAttribute('data-moving')).toBe(false)
    expect(screen.queryByRole('button', { name: 'Pause the swaying' })).toBeNull()
  })

  it('finishes once at the end, and at once when empty', () => {
    const { onFinished } = renderLayout(Clothesline, moments(2), CLOTHESLINE_DEFAULTS)
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
    cleanup()
    expect(renderLayout(Clothesline, [], CLOTHESLINE_DEFAULTS).onFinished).toHaveBeenCalledTimes(1)
  })
})
