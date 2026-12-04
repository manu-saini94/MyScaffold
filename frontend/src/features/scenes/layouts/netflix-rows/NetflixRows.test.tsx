// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { installDomStubs, showAll } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import NetflixRows, { rowsFor } from './index'
import { NETFLIX_ROWS_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('netflix rows grouping', () => {
  it('one row per month of dated moments', () => {
    expect(rowsFor(moments(5, true), 'month', 8, 'en-GB').map((r) => [r.label, r.indices])).toEqual([
      ['July 2021', [0, 1, 2]],
      ['March 2022', [3, 4]],
    ])
  })

  it('undated moments, or groupBy none, become rows of rowSize named by their photos', () => {
    expect(rowsFor(moments(5), 'month', 2).map((r) => [r.label, r.indices])).toEqual([
      ['Photos 1 to 2', [0, 1]],
      ['Photos 3 to 4', [2, 3]],
      ['Photo 5', [4]],
    ])
    expect(rowsFor(moments(5, true), 'none', 4).map((r) => r.indices)).toEqual([[0, 1, 2, 3], [4]])
  })

  it('a month far longer than a row is cut into rows too', () => {
    const rows = rowsFor(moments(3, true), 'month', 1, 'en-GB')
    expect(rows.map((r) => r.label)).toEqual(['July 2021, photo 1', 'July 2021, photo 2', 'July 2021, photo 3'])
  })
})

describe('netflix rows layout', () => {
  it('a titled row per month, each one Tab stop', () => {
    renderLayout(NetflixRows, moments(5, true), NETFLIX_ROWS_DEFAULTS)
    const rows = screen.getAllByRole('region')
    expect(rows).toHaveLength(2)
    expect(within(rows[1]!).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Open Moment 4', 'Open Moment 5'])
    expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Open Moment 1',
      'Open Moment 4',
    ])
  })

  it('Left and Right move within a row; Up and Down jump rows at the same place; a press opens the photo', () => {
    const { onOpenPhoto } = renderLayout(NetflixRows, moments(5, true), NETFLIX_ROWS_DEFAULTS)
    focusOn(screen.getByRole('button', { name: 'Open Moment 1' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe('Open Moment 3')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe('Open Moment 3') // the end of the row
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(focusedName()).toBe('Open Moment 5') // the second row is shorter: its last card
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
    expect(focusedName()).toBe('Open Moment 2')
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(1)
  })

  it('finishes once, below the last row', () => {
    const { onFinished } = renderLayout(NetflixRows, moments(3), NETFLIX_ROWS_DEFAULTS)
    expect(onFinished).not.toHaveBeenCalled()
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('only the first row loads eagerly', () => {
    renderLayout(NetflixRows, moments(5, true), NETFLIX_ROWS_DEFAULTS)
    const loading = (screen.getAllByRole('img') as HTMLImageElement[]).map((i) => i.getAttribute('loading'))
    expect(loading).toEqual(['eager', 'eager', 'eager', 'lazy', 'lazy'])
  })

  it('cards stagger in normally; under reduced motion they only fade', () => {
    renderLayout(NetflixRows, moments(1), NETFLIX_ROWS_DEFAULTS)
    expect((screen.getByRole('listitem') as HTMLElement).style.transform).toContain('translateY(28px)')
    cleanup()
    preferReducedMotion()
    const { container } = renderLayout(NetflixRows, moments(1), NETFLIX_ROWS_DEFAULTS)
    expect((screen.getByRole('listitem') as HTMLElement).style.transform).toBe('')
    expect(container.querySelector('[data-reduced]')).not.toBeNull()
  })

  it('the sideways paging buttons show only on a row that overflows', () => {
    const { container } = renderLayout(NetflixRows, moments(3), NETFLIX_ROWS_DEFAULTS)
    expect(container.querySelectorAll('[data-page]')).toHaveLength(0) // jsdom: nothing is wider than its box
    cleanup()
    const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(2000)
    const narrow = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
    const view = renderLayout(NetflixRows, moments(3), NETFLIX_ROWS_DEFAULTS)
    const pages = [...view.container.querySelectorAll<HTMLButtonElement>('[data-page]')]
    expect(pages.map((b) => b.getAttribute('aria-label'))).toEqual(['Scroll the row back', 'Scroll the row on'])
    expect(pages.every((b) => b.tabIndex === -1 && !b.hasAttribute('aria-hidden'))).toBe(true)
    wide.mockRestore()
    narrow.mockRestore()
  })

  it('an empty chapter finishes at once', () => {
    const { onFinished } = renderLayout(NetflixRows, [], NETFLIX_ROWS_DEFAULTS)
    expect(onFinished).toHaveBeenCalledTimes(1)
  })
})
