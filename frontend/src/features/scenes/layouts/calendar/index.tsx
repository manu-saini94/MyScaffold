import { useId, useMemo, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import type { Moment } from '../../../../types/api'
import { formatDay } from '../../../story/format'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { useRoving } from '../shared/hooks'
import { entrance, layoutAttrs, momentDay, periodLabel, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import type { CalendarParams } from './params'
import styles from './Calendar.module.scss'

const EAGER = 8
const THUMB_SIZES = '(min-width: 820px) 7rem, 14vw'

export interface CalendarMonth {
  /** YYYY-MM */
  key: string
  /** "July 2021", in the visitor's locale. */
  label: string
  /** Days in the month. */
  days: number
  /** The column of the 1st (0 is the week's first day). */
  offset: number
  /** Day of the month to the photos on it (indices into the chapter's moments, story order within a day). */
  photos: Map<number, number[]>
}

export interface CalendarPlan {
  /** Only the months that have photos, in date order. */
  months: CalendarMonth[]
  /** Moments with no date, in story order. */
  undated: number[]
  /** The dated photos in calendar order: the keyboard's order. */
  order: number[]
}

/**
 * The calendar's months. A moment's day is its own date, else the photo's takenAt (momentDay, the rule the timeline
 * uses); the calendar is in date order whatever the story order is.
 */
export function planCalendar(moments: readonly Moment[], weekStart: CalendarParams['weekStart'], locale?: string): CalendarPlan {
  const byMonth = new Map<string, Map<number, number[]>>()
  const undated: number[] = []
  moments.forEach((moment, i) => {
    const day = momentDay(moment)
    if (!day) {
      undated.push(i)
      return
    }
    const key = day.slice(0, 7)
    const days = byMonth.get(key) ?? new Map<number, number[]>()
    const d = Number(day.slice(8, 10))
    days.set(d, [...(days.get(d) ?? []), i])
    byMonth.set(key, days)
  })
  const shift = weekStart === 'monday' ? 1 : 0
  const months = [...byMonth.keys()].sort().map((key): CalendarMonth => {
    const [y, mo] = key.split('-').map(Number) as [number, number]
    const firstWeekday = new Date(Date.UTC(y, mo - 1, 1)).getUTCDay()
    const photos = new Map([...byMonth.get(key)!.entries()].sort(([a], [b]) => a - b))
    return {
      key,
      label: periodLabel(`${key}-01`, 'month', locale),
      days: new Date(Date.UTC(y, mo, 0)).getUTCDate(),
      offset: (firstWeekday - shift + 7) % 7,
      photos,
    }
  })
  const order = months.flatMap((month) => [...month.photos.values()].flat())
  return { months, undated, order }
}

/** The weekday names, short ("Sun") and narrow ("S"), starting with the week's first day. */
function weekdayNames(weekStart: CalendarParams['weekStart'], locale?: string): { short: string; narrow: string }[] {
  const shift = weekStart === 'monday' ? 1 : 0
  // 1 January 2023 was a Sunday
  return Array.from({ length: 7 }, (_, d) => {
    const day = new Date(Date.UTC(2023, 0, 1 + d + shift))
    const name = (weekday: 'short' | 'narrow') => day.toLocaleDateString(locale, { weekday, timeZone: 'UTC' })
    return { short: name('short'), narrow: name('narrow') }
  })
}

/**
 * Calendar: a month page for each month that has photos, the photos on their day (several on one day share the
 * square), in date order. Moments without a date wait in an "Undated" strip under the months. One Tab stop in the
 * calendar and one in the strip; the arrows step in date order; Enter opens. Reduced motion: the months appear with a
 * short fade, nothing moves. Mobile fallback: the built-in names timeline; without one the grid keeps its seven
 * columns, smaller.
 */
export default function Calendar({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<CalendarParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const endRef = useRef<HTMLDivElement>(null)
  const plan = useMemo(() => planCalendar(moments, params.weekStart), [moments, params.weekStart])
  const weekdays = useMemo(() => weekdayNames(params.weekStart), [params.weekStart])
  const slotOf = useMemo(() => new Map(plan.order.map((index, slot) => [index, slot])), [plan.order])
  const dated = useRoving(plan.order.length)
  const undated = useRoving(plan.undated.length)
  const baseId = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useOnVisible(endRef, finish)

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>No days to show yet.</p>
      </div>
    )
  }

  const keys = (roving: ReturnType<typeof useRoving>, size: number) => (e: KeyboardEvent<HTMLElement>) => {
    const target = stepIndex(e.key, roving.active, size)
    if (target === null) return
    e.preventDefault()
    roving.focus(target)
  }

  /** A photo button; on the calendar its name also says the day ("Open Moment 2, 3 February 2024"). */
  const photoButton = (index: number, roving: ReturnType<typeof useRoving>, slot: number, className: string | undefined, onDay: boolean) => {
    const moment = moments[index]!
    const label = photoLabel(moment, index, count)
    const day = onDay ? formatDay(momentDay(moment)) : null
    return (
      <button
        key={moment.id}
        ref={roving.register(slot)}
        type="button"
        className={className}
        tabIndex={roving.tabIndex(slot)}
        onFocus={() => roving.setActive(slot)}
        onClick={() => onOpenPhoto(index)}
        aria-label={day ? `Open ${label}, ${day}` : `Open ${label}`}
      >
        <span className={styles.photo}>
          <ProgressiveImage media={moment.media} alt={label} priority={slot < EAGER} className={styles.img} sizes={THUMB_SIZES} />
        </span>
      </button>
    )
  }

  return (
    <section className={styles.root} style={style} {...data} data-reduced={reduced || undefined} aria-label="Calendar">
      {plan.months.length > 0 && (
        <div className={styles.months} onKeyDown={keys(dated, plan.order.length)}>
          {plan.months.map((month, mi) => {
            const titleId = `${baseId}-${month.key}`
            return (
              // a group, not a region: the calendar is the one landmark, its months the parts of it
              <m.div
                key={month.key}
                role="group"
                data-month={month.key}
                className={styles.month}
                aria-labelledby={titleId}
                {...entrance(params.entranceAnimation, reduced, mi)}
              >
                <h2 id={titleId} className={styles.monthTitle}>
                  {month.label}
                </h2>
                <div className={styles.weekdays} aria-hidden="true">
                  {weekdays.map((name, d) => (
                    <span key={d}>
                      <span className={styles.short}>{name.short}</span>
                      <span className={styles.narrow}>{name.narrow}</span>
                    </span>
                  ))}
                </div>
                <ol className={styles.days}>
                  {Array.from({ length: month.days }, (_, d) => {
                    const day = d + 1
                    const photos = month.photos.get(day) ?? []
                    return (
                      <li
                        key={day}
                        data-day={day}
                        data-photos={photos.length || undefined}
                        className={styles.day}
                        style={day === 1 ? { gridColumnStart: month.offset + 1 } : undefined}
                      >
                        {photos.length > 0 && (
                          <span className={styles.dayPhotos} style={{ '--cols': Math.ceil(Math.sqrt(photos.length)) } as CSSProperties}>
                            {photos.map((index) => photoButton(index, dated, slotOf.get(index)!, styles.dayPhoto, true))}
                          </span>
                        )}
                        <span className={styles.dayNumber}>{day}</span>
                      </li>
                    )
                  })}
                </ol>
              </m.div>
            )
          })}
        </div>
      )}
      {plan.undated.length > 0 && (
        <section className={styles.undated} aria-labelledby={`${baseId}-undated`}>
          <h2 id={`${baseId}-undated`} className={styles.undatedTitle}>
            Undated
          </h2>
          <ul className={styles.strip} onKeyDown={keys(undated, plan.undated.length)}>
            {plan.undated.map((index, k) => (
              <li key={moments[index]!.id}>{photoButton(index, undated, k, styles.stray, false)}</li>
            ))}
          </ul>
        </section>
      )}
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </section>
  )
}
