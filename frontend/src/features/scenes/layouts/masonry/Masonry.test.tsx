// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { installDomStubs, showAll } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import Masonry, { masonryColumns } from './index'
import { MASONRY_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('masonry layout', () => {
  it('columns follow the width and the param, never more than there are photos', () => {
    expect(masonryColumns(390, 3, 10)).toBe(2)
    expect(masonryColumns(700, 4, 10)).toBe(3)
    expect(masonryColumns(1440, 3, 10)).toBe(3)
    expect(masonryColumns(1440, 5, 10)).toBe(5)
    expect(masonryColumns(1440, 3, 2)).toBe(2)
  })

  it('is one Tab stop; the arrows move in story order and the photo opens on press', () => {
    const { onOpenPhoto } = renderLayout(Masonry, moments(6), MASONRY_DEFAULTS)
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(6)
    expect(buttons.filter((b) => b.tabIndex === 0).map((b) => b.getAttribute('aria-label'))).toEqual(['Open Moment 1'])
    focusOn(screen.getByRole('button', { name: 'Open Moment 1' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe('Open Moment 2')
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(focusedName()).toBe('Open Moment 6')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    expect(focusedName()).toBe('Open Moment 5')
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(4)
  })

  it('Up and Down stay within a column', () => {
    // jsdom has no layout: the window width (1024) gives three columns, filled 1 2 3 / 4 5 6 for equal photos
    renderLayout(Masonry, moments(6), MASONRY_DEFAULTS)
    focusOn(screen.getByRole('button', { name: 'Open Moment 2' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(focusedName()).toBe('Open Moment 5')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
    expect(focusedName()).toBe('Open Moment 2')
  })

  it('finishes once, when its end comes into view', () => {
    const { onFinished } = renderLayout(Masonry, moments(3), MASONRY_DEFAULTS)
    expect(onFinished).not.toHaveBeenCalled()
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('hidden captions stay out of sight but name the photo; below captions show', () => {
    renderLayout(Masonry, moments(2), MASONRY_DEFAULTS)
    expect(screen.queryByText('Moment 1')).toBeNull()
    expect(screen.getByRole('img', { name: 'Moment 1' })).toBeTruthy()
    cleanup()
    renderLayout(Masonry, moments(2), { ...MASONRY_DEFAULTS, captionPosition: 'below' })
    expect(screen.getByText('Moment 1')).toBeTruthy()
  })

  it('images load lazily after the first four, with their own width and height', () => {
    renderLayout(Masonry, moments(6), MASONRY_DEFAULTS)
    const imgs = screen.getAllByRole('img') as HTMLImageElement[]
    const loading = Object.fromEntries(imgs.map((i) => [i.alt, i.getAttribute('loading')]))
    expect(loading).toEqual({ 'Moment 1': 'eager', 'Moment 2': 'eager', 'Moment 3': 'eager', 'Moment 4': 'eager', 'Moment 5': 'lazy', 'Moment 6': 'lazy' })
    expect(imgs[0]!.getAttribute('width')).toBe('1200')
    expect(imgs[0]!.getAttribute('height')).toBe('900')
  })

  it('rises into view normally; under reduced motion it only fades, with no movement', () => {
    renderLayout(Masonry, moments(1), MASONRY_DEFAULTS)
    expect((screen.getByRole('listitem') as HTMLElement).style.transform).toContain('translateY(28px)')
    cleanup()
    preferReducedMotion()
    const { container } = renderLayout(Masonry, moments(1), MASONRY_DEFAULTS)
    const item = screen.getByRole('listitem') as HTMLElement
    expect(item.style.transform).toBe('')
    expect(item.style.opacity).toBe('0')
    expect(container.querySelector('[data-reduced]')).not.toBeNull()
  })

  it('an empty chapter finishes at once', () => {
    const { onFinished } = renderLayout(Masonry, [], MASONRY_DEFAULTS)
    expect(onFinished).toHaveBeenCalledTimes(1)
    expect(screen.getByText('No photos here yet.')).toBeTruthy()
  })
})
