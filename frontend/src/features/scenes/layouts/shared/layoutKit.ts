/**
 * Small pieces every scene layout uses: the photo's accessible name, its date, arrow-key steps, the "finished" latch,
 * the shared params as CSS variables, and the entrance animation. Pure or tiny hooks only.
 */
import { useCallback, useEffect, useRef, type CSSProperties } from 'react'
import type { Moment } from '../../../../types/api'
import type { LayoutParams } from '../schema'
import { localDay } from './localDay'

/** What a photo button says: its caption, else its place in the chapter. */
export function photoLabel(moment: Moment, index: number, count: number): string {
  return moment.caption ?? `Photo ${index + 1} of ${count}`
}

/**
 * The moment's day as YYYY-MM-DD: when it happened (a calendar date, as written), else the day the photo was taken on
 * the viewer's own clock (localDay); null when neither is known.
 */
export function momentDay(moment: Moment): string | null {
  return moment.happenedOn ? localDay(moment.happenedOn.slice(0, 10)) : localDay(moment.media.takenAt)
}

/** "July 2021" or "2021" for a YYYY-MM-DD day, in the visitor's locale. */
export function periodLabel(day: string, by: 'month' | 'year', locale?: string): string {
  const [y, mo] = day.split('-').map(Number)
  if (by === 'year') return String(y)
  return new Date(Date.UTC(y!, (mo ?? 1) - 1, 1)).toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

/** How far (px) or how fast (px/s) a drag must go to move to another photo (the swipeable layouts). */
const SWIPE_DISTANCE = 90
const SWIPE_SPEED = 500

/** Where a horizontal drag that ended at `offset` with `velocity` leads: 1 next, -1 previous, 0 back in place. */
export function swipeStep(offset: number, velocity: number): -1 | 0 | 1 {
  if (offset <= -SWIPE_DISTANCE || velocity <= -SWIPE_SPEED) return 1
  if (offset >= SWIPE_DISTANCE || velocity >= SWIPE_SPEED) return -1
  return 0
}

/** What motion hands a drag-end handler: how far and how fast the drag went. */
export interface DragEndInfo {
  offset: { x: number }
  velocity: { x: number }
}

/**
 * The end of a swipe in a swipeable layout (call it from motion's onDragEnd): steps by the drag's verdict, and clears
 * `dragged` a frame later, so the click that ends this drag is still ignored but the next real press is not.
 */
export function endSwipe(info: DragEndInfo, dragged: { current: boolean }, onStep: (step: 1 | -1) => void): void {
  const step = swipeStep(info.offset.x, info.velocity.x)
  if (step !== 0) onStep(step)
  requestAnimationFrame(() => {
    dragged.current = false
  })
}

const NEXT = new Set(['ArrowRight', 'ArrowDown'])
const PREV = new Set(['ArrowLeft', 'ArrowUp'])

/** The index an arrow, Home or End key moves to in a list of `count`, clamped; null for any other key. */
export function stepIndex(key: string, from: number, count: number, keys: { next: Set<string>; prev: Set<string> } = { next: NEXT, prev: PREV }): number | null {
  if (count <= 0) return null
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  if (keys.next.has(key)) return Math.min(count - 1, from + 1)
  if (keys.prev.has(key)) return Math.max(0, from - 1)
  return null
}

export const HORIZONTAL = { next: new Set(['ArrowRight']), prev: new Set(['ArrowLeft']) }
export const VERTICAL = { next: new Set(['ArrowDown']), prev: new Set(['ArrowUp']) }

/** `finish()` calls `onFinished` the first time only (the layouts' "reached the end" convention). */
export function useFinishOnce(onFinished: () => void): () => void {
  const done = useRef(false)
  const cb = useRef(onFinished)
  useEffect(() => {
    cb.current = onFinished
  }, [onFinished])
  return useCallback(() => {
    if (done.current) return
    done.current = true
    cb.current()
  }, [])
}

/** An empty chapter has nothing to reach: it is finished as soon as it shows. */
export function useFinishedWhenEmpty(empty: boolean, finish: () => void): void {
  useEffect(() => {
    if (empty) finish()
  }, [empty, finish])
}

/**
 * The shared params as CSS variables and data attributes on a layout's root: gap and radius in px, the card ratio,
 * and the shadow, hover and caption choices the stylesheet keys on. Values are already validated by the schema.
 */
export function layoutAttrs(params: LayoutParams): { style: CSSProperties; data: Record<string, string> } {
  const style: Record<string, string> = {}
  if (params.gap !== undefined) style['--layout-gap'] = `${params.gap}px`
  if (params.cardRadius !== undefined) style['--layout-radius'] = `${params.cardRadius}px`
  if (params.aspectRatio !== undefined) style['--layout-aspect'] = params.aspectRatio.replace('/', ' / ')
  const data: Record<string, string> = {}
  if (params.shadow) data['data-shadow'] = params.shadow
  if (params.hoverEffect) data['data-hover'] = params.hoverEffect
  if (params.captionPosition) data['data-caption'] = params.captionPosition
  return { style: style as CSSProperties, data }
}

const EASE = [0.16, 1, 0.3, 1] as const

/**
 * motion props for an item entering the view: fade, rise, scale, stagger (rise, delayed by its place) or none.
 * Reduced motion keeps only a short fade, without movement.
 */
export function entrance(kind: LayoutParams['entranceAnimation'], reduced: boolean, order = 0) {
  if (kind === 'none') return { initial: false as const }
  if (reduced) {
    return { initial: { opacity: 0 }, whileInView: { opacity: 1 }, viewport: { once: true }, transition: { duration: 0.3 } }
  }
  const from = kind === 'scale' ? { opacity: 0, scale: 0.94 } : kind === 'fade' ? { opacity: 0 } : { opacity: 0, y: 28 }
  return {
    initial: from,
    whileInView: { opacity: 1, scale: 1, y: 0 },
    viewport: { once: true, margin: '0px 0px -6% 0px' },
    transition: { duration: 0.7, ease: EASE, delay: kind === 'stagger' ? Math.min(order, 6) * 0.06 : 0 },
  }
}
