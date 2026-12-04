// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { formatDay } from '../../../story/format'
import { installDomStubs, moment, showAll } from '../../../world/test-support'
import type { Moment } from '../../../../types/api'
import { periodLabel } from '../shared/layoutKit'
import { focusedName, focusOn, preferReducedMotion, renderLayout } from '../shared/testSupport'
import Calendar, { planCalendar } from './index'
import { CALENDAR_DEFAULTS } from './params'

// the photo's takenAt is read on the viewer's clock: pin the clock to India
const TZ = process.env.TZ
beforeEach(() => {
  process.env.TZ = 'Asia/Kolkata'
  installDomStubs()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  process.env.TZ = TZ
})

const scss = () => readFileSync(resolve(process.cwd(), 'src/features/scenes/layouts/calendar/Calendar.module.scss'), 'utf8')
const dayName = (caption: string, day: string) => `Open ${caption}, ${formatDay(day)}`

/** Moment `i` on `happenedOn`, or only with the photo's takenAt, or with no date at all. */
const on = (i: number, happenedOn: string | null, takenAt: string | null = null): Moment => {
  const base = moment(i)
  return { ...base, happenedOn, media: { ...base.media, takenAt } }
}

// story order is not date order: the calendar sorts by day, the undated keep story order
const CHAPTER = [
  on(1, '2022-03-14'),
  on(2, '2021-07-01'),
  on(3, null),
  on(4, '2021-07-01'),
  on(5, null, '2021-07-19T18:45:00Z'), // 00:15 on 20 July in India, still 19 July in UTC
  on(6, null),
]

describe('calendar plan', () => {
  it('one month per month that has photos, in date order, each photo on its day', () => {
    const plan = planCalendar(CHAPTER, 'sunday')
    expect(plan.months.map((m) => m.key)).toEqual(['2021-07', '2022-03'])
    const july = plan.months[0]!
    expect(july.days).toBe(31)
    expect(july.photos.get(1)).toEqual([1, 3])
    expect(july.photos.get(20)).toEqual([4]) // the photo's takenAt, on the viewer's clock, when the moment has no date
    expect(plan.months[1]!.days).toBe(31)
    expect(plan.months[1]!.photos.get(14)).toEqual([0])
    expect(plan.undated).toEqual([2, 5])
    expect(plan.order).toEqual([1, 3, 4, 0])
  })

  it('the first day sits under its weekday: 1 July 2021 was a Thursday', () => {
    expect(planCalendar(CHAPTER, 'sunday').months[0]!.offset).toBe(4)
    expect(planCalendar(CHAPTER, 'monday').months[0]!.offset).toBe(3)
    expect(planCalendar([on(1, '2024-02-10')], 'sunday').months[0]!.days).toBe(29)
  })

  it('nothing dated: no months, everything undated', () => {
    const plan = planCalendar([on(1, null), on(2, null)], 'sunday')
    expect(plan.months).toEqual([])
    expect(plan.undated).toEqual([0, 1])
  })
})

describe('calendar layout', () => {
  it('draws a titled month grid with every day, the photos on theirs, and an Undated strip', () => {
    renderLayout(Calendar, CHAPTER, CALENDAR_DEFAULTS)
    const july = screen.getByRole('group', { name: periodLabel('2021-07-01', 'month') })
    expect(within(july).getAllByRole('listitem')).toHaveLength(31)
    expect(within(july).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      dayName('Moment 2', '2021-07-01'), dayName('Moment 4', '2021-07-01'), dayName('Moment 5', '2021-07-20'),
    ])
    const undated = screen.getByRole('region', { name: 'Undated' })
    expect(within(undated).getAllByRole('button')).toHaveLength(2)
  })

  it('one landmark for the calendar: the months are groups inside it, the Undated strip its own region', () => {
    renderLayout(Calendar, CHAPTER, CALENDAR_DEFAULTS)
    const name = (el: HTMLElement) => el.getAttribute('aria-label') ?? document.getElementById(el.getAttribute('aria-labelledby')!)!.textContent
    expect(screen.getAllByRole('region').map(name)).toEqual(['Calendar', 'Undated'])
    expect(screen.getAllByRole('group').map(name)).toEqual([periodLabel('2021-07-01', 'month'), periodLabel('2022-03-01', 'month')])
  })

  it("a day photo's focus ring is drawn inside it, above the photo, so the day square's clip cannot hide it", () => {
    const css = scss()
    expect(css).toMatch(/\.dayPhotos \{[^}]*overflow: hidden;/)
    // a layer over the image (the image would cover an inset shadow on the button itself)
    const ring = /\.dayPhoto \{[\s\S]*?&:focus-visible::after \{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(ring).toMatch(/position: absolute;/)
    expect(ring).toMatch(/inset: 0;/)
    expect(ring).toMatch(/z-index: 1;/)
    expect(ring).toMatch(/pointer-events: none;/)
    expect(ring).toMatch(/box-shadow: inset 0 0 0 2px var\(--focus\), inset 0 0 0 5px var\(--bg\);/)
  })

  it('the first day of the month starts under its weekday column', () => {
    const { container } = renderLayout(Calendar, CHAPTER, CALENDAR_DEFAULTS)
    const first = container.querySelector<HTMLElement>('[data-day="1"]')!
    expect(first.style.gridColumnStart).toBe('5')
  })

  it('one Tab stop in the calendar and one in the strip; the arrows go in date order; Enter opens', () => {
    const { onOpenPhoto } = renderLayout(Calendar, CHAPTER, CALENDAR_DEFAULTS)
    const stops = screen.getAllByRole('button', { name: /^Open/ }).filter((b) => b.tabIndex === 0)
    expect(stops.map((b) => b.getAttribute('aria-label'))).toEqual([dayName('Moment 2', '2021-07-01'), 'Open Moment 3'])
    focusOn(screen.getByRole('button', { name: dayName('Moment 2', '2021-07-01') }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe(dayName('Moment 4', '2021-07-01'))
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(focusedName()).toBe(dayName('Moment 1', '2022-03-14'))
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(0)
  })

  it('a chapter with no dates shows only the Undated strip', () => {
    renderLayout(Calendar, [on(1, null), on(2, null)], CALENDAR_DEFAULTS)
    expect(screen.getByRole('region', { name: 'Undated' })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /^Open/ })).toHaveLength(2)
  })

  it('reduced motion: the root says so and the photos enter without movement', () => {
    preferReducedMotion()
    const { container } = renderLayout(Calendar, CHAPTER, CALENDAR_DEFAULTS)
    expect(container.querySelector('[data-reduced]')).not.toBeNull()
    const month = container.querySelector<HTMLElement>('[data-month]')!
    expect(month.style.transform).toBe('')
  })

  it('finishes once at the end, and at once when empty', () => {
    const { onFinished } = renderLayout(Calendar, CHAPTER, CALENDAR_DEFAULTS)
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
    cleanup()
    expect(renderLayout(Calendar, [], CALENDAR_DEFAULTS).onFinished).toHaveBeenCalledTimes(1)
  })
})
