// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { installDomStubs, showAll } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import { heartGrid, spreadOver } from './heart'
import HeartMosaic, { MAX_HEART_PHOTOS } from './index'
import { HEART_MOSAIC_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('heart mosaic layout', () => {
  it('places each photo explicitly on a heart cell, in reading order, and keeps the spare cells as tiles', () => {
    const { container } = renderLayout(HeartMosaic, moments(10), HEART_MOSAIC_DEFAULTS)
    const grid = heartGrid(10)
    const photos = screen.getAllByRole('listitem')
    expect(photos).toHaveLength(10)
    expect(photos.map((li) => [li.style.gridColumn, li.style.gridRow])).toEqual(
      spreadOver(grid.cells.length, 10).map((c) => [String(grid.cells[c]!.col + 1), String(grid.cells[c]!.row + 1)]),
    )
    expect(container.querySelectorAll('li[aria-hidden="true"]')).toHaveLength(grid.cells.length - 10)
  })

  it(`fewer than minPhotos (or more than ${MAX_HEART_PHOTOS}) draws masonry instead`, () => {
    renderLayout(HeartMosaic, moments(7), HEART_MOSAIC_DEFAULTS)
    expect(screen.getAllByRole('listitem')[0]!.getAttribute('aria-posinset')).toBe('1') // masonry's list
    cleanup()
    renderLayout(HeartMosaic, moments(7), { ...HEART_MOSAIC_DEFAULTS, minPhotos: 5 })
    expect(screen.getAllByRole('listitem')[0]!.getAttribute('aria-posinset')).toBeNull()
  })

  it(`more than ${MAX_HEART_PHOTOS} photos draws masonry too (the cells would be too small to read)`, () => {
    renderLayout(HeartMosaic, moments(MAX_HEART_PHOTOS + 1), HEART_MOSAIC_DEFAULTS)
    expect(screen.getAllByRole('listitem')[0]!.getAttribute('aria-posinset')).toBe('1')
    cleanup()
    renderLayout(HeartMosaic, moments(MAX_HEART_PHOTOS), HEART_MOSAIC_DEFAULTS)
    expect(screen.getAllByRole('listitem')[0]!.getAttribute('aria-posinset')).toBeNull()
  })

  it('one Tab stop; the arrows step in story order; a press opens the photo', () => {
    const { onOpenPhoto } = renderLayout(HeartMosaic, moments(9), HEART_MOSAIC_DEFAULTS)
    expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0)).toHaveLength(1)
    focusOn(screen.getByRole('button', { name: 'Open Moment 4' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe('Open Moment 5')
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(4)
  })

  it('finishes once below the heart', () => {
    const { onFinished } = renderLayout(HeartMosaic, moments(8), HEART_MOSAIC_DEFAULTS)
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('under reduced motion the tiles appear without moving', () => {
    preferReducedMotion()
    renderLayout(HeartMosaic, moments(8), { ...HEART_MOSAIC_DEFAULTS, entranceAnimation: 'rise' })
    expect(screen.getAllByRole('listitem')[0]!.style.transform).toBe('')
  })

  it('an empty chapter finishes at once', () => {
    expect(renderLayout(HeartMosaic, [], HEART_MOSAIC_DEFAULTS).onFinished).toHaveBeenCalledTimes(1)
  })
})
