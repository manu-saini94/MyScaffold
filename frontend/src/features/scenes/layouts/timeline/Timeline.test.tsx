// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { installDomStubs, showAll } from '../../../world/test-support'
import { groupByPeriod } from '../shared/groups'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import Timeline, { sideOf } from './index'
import { TIMELINE_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('timeline grouping', () => {
  it('groups consecutive moments by month, in story order; undated ones join the run before them', () => {
    const list = moments(5, true)
    list[3] = { ...list[3]!, happenedOn: null }
    const groups = groupByPeriod(list, 'month', 'en-GB')
    expect(groups.map((g) => [g.label, g.indices])).toEqual([
      ['July 2021', [0, 1, 2, 3]],
      ['March 2022', [4]],
    ])
    expect(groupByPeriod(list, 'year', 'en-GB').map((g) => g.label)).toEqual(['2021', '2022'])
  })

  it('undated moments at the start are their own unlabelled group; the photo date is used when there is no day', () => {
    const list = moments(3)
    list[2] = { ...list[2]!, media: { ...list[2]!.media, takenAt: '2020-01-05T10:00:00Z' } }
    expect(groupByPeriod(list, 'month', 'en-GB').map((g) => [g.label, g.indices])).toEqual([
      [null, [0, 1]],
      ['January 2020', [2]],
    ])
  })

  it('alternates sides, or keeps to one', () => {
    expect([0, 1, 2].map((i) => sideOf('alternate', i))).toEqual(['start', 'end', 'start'])
    expect([0, 1].map((i) => sideOf('left', i))).toEqual(['start', 'start'])
    expect([0, 1].map((i) => sideOf('right', i))).toEqual(['end', 'end'])
  })
})

describe('timeline layout', () => {
  it('shows a heading per month, and each photo with its date and caption', () => {
    renderLayout(Timeline, moments(4, true), TIMELINE_DEFAULTS)
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings).toHaveLength(2)
    expect(screen.getByText('Moment 2')).toBeTruthy()
    expect(screen.getAllByRole('listitem').map((li) => li.dataset.side)).toEqual(['start', 'end', 'start', 'end'])
  })

  it('is one Tab stop; the arrows step through every photo in order, across months, and a press opens it', () => {
    const { onOpenPhoto } = renderLayout(Timeline, moments(4, true), TIMELINE_DEFAULTS)
    expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0)).toHaveLength(1)
    focusOn(screen.getByRole('button', { name: 'Open Moment 3' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(focusedName()).toBe('Open Moment 4')
    fireEvent.keyDown(document.activeElement!, { key: 'Home' })
    expect(focusedName()).toBe('Open Moment 1')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
    expect(focusedName()).toBe('Open Moment 1')
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(0)
  })

  it('finishes once, at its end', () => {
    const { onFinished } = renderLayout(Timeline, moments(2), TIMELINE_DEFAULTS)
    expect(onFinished).not.toHaveBeenCalled()
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('no headings with groupBy none, and no captions when hidden', () => {
    renderLayout(Timeline, moments(3, true), { ...TIMELINE_DEFAULTS, groupBy: 'none', captionPosition: 'hidden' })
    expect(screen.queryAllByRole('heading')).toHaveLength(0)
    expect(screen.queryByText('Moment 1')).toBeNull()
  })

  it('under reduced motion the cards fade in without rising', () => {
    renderLayout(Timeline, moments(1), TIMELINE_DEFAULTS)
    expect((screen.getByRole('listitem') as HTMLElement).style.transform).toContain('translateY(28px)')
    cleanup()
    preferReducedMotion()
    renderLayout(Timeline, moments(1), TIMELINE_DEFAULTS)
    expect((screen.getByRole('listitem') as HTMLElement).style.transform).toBe('')
  })

  it('an empty chapter finishes at once', () => {
    const { onFinished } = renderLayout(Timeline, [], TIMELINE_DEFAULTS)
    expect(onFinished).toHaveBeenCalledTimes(1)
  })
})
