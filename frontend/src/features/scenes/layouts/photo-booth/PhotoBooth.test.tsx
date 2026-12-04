// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { formatDay } from '../../../story/format'
import { installDomStubs, showAll } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import PhotoBooth, { boothStrips, stripTilt } from './index'
import { PHOTO_BOOTH_DEFAULTS } from './params'

beforeEach(() => installDomStubs())

/** The footer's short day ("1 Jul 2021" in en-GB), in the visitor's locale. */
const shortDay = (y: number, m: number, d: number) =>
  new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('photo booth strips', () => {
  it('cut the story into strips of perStrip, in order; the last one may be short', () => {
    expect(boothStrips(10, 4)).toEqual([[0, 1, 2, 3], [4, 5, 6, 7], [8, 9]])
    expect(boothStrips(3, 4)).toEqual([[0, 1, 2]])
    expect(boothStrips(0, 4)).toEqual([])
  })

  it('lean gently within the tilt param, the same way every visit', () => {
    for (const id of ['m1', 'm2', 'm3', 'm4', 'm5']) {
      expect(Math.abs(stripTilt(id, 3))).toBeLessThanOrEqual(3)
      expect(stripTilt(id, 3)).toBe(stripTilt(id, 3))
    }
    expect(stripTilt('m1', 0)).toBe(0)
  })
})

describe('photo booth layout', () => {
  it('draws strips of four photos, each strip tilted, with the day of its first photo under it', () => {
    const { container } = renderLayout(PhotoBooth, moments(6, true), PHOTO_BOOTH_DEFAULTS)
    const strips = screen.getAllByRole('listitem').filter((li) => li.dataset.strip !== undefined)
    expect(strips).toHaveLength(2)
    expect(within(strips[0]!).getAllByRole('button')).toHaveLength(4)
    expect(within(strips[1]!).getAllByRole('button')).toHaveLength(2)
    expect(strips[0]!.style.getPropertyValue('--tilt')).toMatch(/^-?\d+(\.\d)?deg$/)
    const footers = [...container.querySelectorAll('p')].map((p) => p.textContent)
    expect(footers).toEqual([shortDay(2021, 7, 1), shortDay(2022, 3, 5)])
    expect(footers[0]).not.toBe(formatDay('2021-07-01'))
  })

  it('is one Tab stop; the arrows step through the strips in story order; Enter opens the photo', () => {
    const { onOpenPhoto } = renderLayout(PhotoBooth, moments(6), PHOTO_BOOTH_DEFAULTS)
    expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0).map((b) => b.getAttribute('aria-label'))).toEqual(['Open Moment 1'])
    focusOn(screen.getByRole('button', { name: 'Open Moment 4' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(focusedName()).toBe('Open Moment 5')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    expect(focusedName()).toBe('Open Moment 4')
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(focusedName()).toBe('Open Moment 6')
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(5)
  })

  it('the footer stays on one line, the same height under every strip', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/features/scenes/layouts/photo-booth/PhotoBooth.module.scss'), 'utf8')
    expect(css).toMatch(/\.footer \{[^}]*white-space: nowrap;/)
  })

  it('perStrip changes the strip length', () => {
    renderLayout(PhotoBooth, moments(6), { ...PHOTO_BOOTH_DEFAULTS, perStrip: 3 })
    expect(screen.getAllByRole('listitem').filter((li) => li.dataset.strip !== undefined)).toHaveLength(2)
  })

  it('captions stay hidden by default but name the photo; below shows them on the strip', () => {
    renderLayout(PhotoBooth, moments(2), PHOTO_BOOTH_DEFAULTS)
    expect(screen.queryByText('Moment 1')).toBeNull()
    expect(screen.getByRole('img', { name: 'Moment 1' })).toBeTruthy()
    cleanup()
    renderLayout(PhotoBooth, moments(2), { ...PHOTO_BOOTH_DEFAULTS, captionPosition: 'below' })
    expect(screen.getByText('Moment 1')).toBeTruthy()
  })

  it('reduced motion: no entrance movement, and the root says so for the stylesheet', () => {
    preferReducedMotion()
    const { container } = renderLayout(PhotoBooth, moments(2), PHOTO_BOOTH_DEFAULTS)
    const strip = screen.getAllByRole('listitem').find((li) => li.dataset.strip !== undefined)!
    expect(strip.style.transform).toBe('')
    expect(container.querySelector('[data-reduced]')).not.toBeNull()
  })

  it('finishes once at the end, and at once when empty', () => {
    const { onFinished } = renderLayout(PhotoBooth, moments(2), PHOTO_BOOTH_DEFAULTS)
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
    cleanup()
    expect(renderLayout(PhotoBooth, [], PHOTO_BOOTH_DEFAULTS).onFinished).toHaveBeenCalledTimes(1)
  })
})
