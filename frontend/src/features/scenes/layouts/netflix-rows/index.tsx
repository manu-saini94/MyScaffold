import { useCallback, useEffect, useId, useMemo, useRef, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import type { Moment } from '../../../../types/api'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { chunk, groupByPeriod, type PhotoGroup } from '../shared/groups'
import { useOverflowsX, useRoving } from '../shared/hooks'
import { entrance, HORIZONTAL, layoutAttrs, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import type { NetflixRowsParams } from './params'
import styles from './NetflixRows.module.scss'

/** Photos eager in the first row; everything else loads lazily as it nears the view (sideways too). */
const EAGER = 4

/**
 * The rows: one per month or year (story order), or chunks of `rowSize` with groupBy none. A run with no dates, or
 * one longer than a row should be, is cut into chunks; chunk rows are named by their photo numbers.
 */
export function rowsFor(moments: readonly Moment[], groupBy: NetflixRowsParams['groupBy'], rowSize: number, locale?: string): PhotoGroup[] {
  const groups = groupBy === 'none' ? [{ key: 'all', label: null, indices: moments.map((_, i) => i) }] : groupByPeriod(moments, groupBy, locale)
  return groups.flatMap((group) => {
    if (group.label && group.indices.length <= rowSize * 2) return [group]
    return chunk(group.indices.length, rowSize).map((c, k) => {
      const indices = c.indices.map((j) => group.indices[j]!)
      const [first, end] = [indices[0]! + 1, indices.at(-1)! + 1]
      const range = first === end ? `Photo ${first}` : `Photos ${first} to ${end}`
      return { key: `${group.key}-${k}`, label: group.label ? `${group.label}, ${range.toLowerCase()}` : range, indices }
    })
  })
}

/**
 * Netflix rows: titled rows of photo cards that scroll sideways, like the home's chapter rows. Each row is one Tab
 * stop (roving tabindex, the WorldCardRow pattern): Left/Right move within the row, Up/Down jump to the row above or
 * below, Enter opens. Mobile fallback: none (the rows swipe).
 */
export default function NetflixRows({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<NetflixRowsParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const endRef = useRef<HTMLDivElement>(null)
  const rows = useMemo(() => rowsFor(moments, params.groupBy, params.rowSize), [moments, params.groupBy, params.rowSize])
  const focusers = useRef<((col: number) => void)[]>([])
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useOnVisible(endRef, finish)

  const registerFocus = useCallback((row: number, focusAt: (col: number) => void) => {
    focusers.current[row] = focusAt
  }, [])

  const onVertical = useCallback(
    (row: number, step: 1 | -1, col: number) => {
      const target = Math.min(rows.length - 1, Math.max(0, row + step))
      if (target !== row) focusers.current[target]?.(col)
    },
    [rows.length],
  )

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>Nothing showing here yet.</p>
      </div>
    )
  }

  return (
    <div className={styles.root} style={style} {...data} data-peek={params.peek || undefined} data-reduced={reduced || undefined}>
      {rows.map((row, r) => (
        <Row
          key={row.key}
          row={row}
          rowIndex={r}
          moments={moments}
          params={params}
          reduced={reduced}
          onOpenPhoto={onOpenPhoto}
          onVertical={onVertical}
          registerFocus={registerFocus}
        />
      ))}
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}

interface RowProps {
  row: PhotoGroup
  rowIndex: number
  moments: readonly Moment[]
  params: NetflixRowsParams
  reduced: boolean
  onOpenPhoto: (index: number) => void
  onVertical: (row: number, step: 1 | -1, col: number) => void
  registerFocus: (row: number, focusAt: (col: number) => void) => void
}

function Row({ row, rowIndex, moments, params, reduced, onOpenPhoto, onVertical, registerFocus }: RowProps) {
  const roving = useRoving(row.indices.length)
  const scrollerRef = useRef<HTMLUListElement>(null)
  const overflows = useOverflowsX(scrollerRef)
  const titleId = useId()
  const { focus } = roving
  const size = row.indices.length
  useEffect(() => registerFocus(rowIndex, (col) => focus(Math.min(col, size - 1))), [registerFocus, rowIndex, focus, size])

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      onVertical(rowIndex, e.key === 'ArrowUp' ? -1 : 1, roving.active)
      return
    }
    const target = stepIndex(e.key, roving.active, row.indices.length, HORIZONTAL)
    if (target === null) return
    e.preventDefault()
    roving.focus(target)
  }

  const page = (dir: 1 | -1) => {
    const el = scrollerRef.current
    el?.scrollBy?.({ left: dir * el.clientWidth * 0.85, behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <section className={styles.row} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {row.label}
      </h2>
      <div className={styles.rail}>
        {overflows && (
          <button type="button" className={`${styles.page} ${styles.pagePrev}`} data-page="" tabIndex={-1} aria-label="Scroll the row back" onClick={() => page(-1)}>
            ‹
          </button>
        )}
        <ul ref={scrollerRef} className={styles.cards} onKeyDown={onKeyDown}>
          {row.indices.map((i, k) => {
            const moment = moments[i]!
            const label = photoLabel(moment, i, moments.length)
            return (
              <m.li key={moment.id} className={styles.item} {...entrance(params.entranceAnimation, reduced, k)}>
                <button
                  ref={roving.register(k)}
                  type="button"
                  className={styles.card}
                  tabIndex={roving.tabIndex(k)}
                  onFocus={() => roving.setActive(k)}
                  onClick={() => onOpenPhoto(i)}
                  aria-label={`Open ${label}`}
                >
                  <span className={styles.photo}>
                    <ProgressiveImage media={moment.media} alt={label} priority={rowIndex === 0 && k < EAGER} className={styles.img} sizes="(min-width: 820px) 15rem, 42vw" />
                  </span>
                  {moment.caption && params.captionPosition !== 'hidden' && (
                    <span className={styles.caption} aria-hidden="true">
                      {moment.caption}
                    </span>
                  )}
                </button>
              </m.li>
            )
          })}
        </ul>
        {overflows && (
          <button type="button" className={`${styles.page} ${styles.pageNext}`} data-page="" tabIndex={-1} aria-label="Scroll the row on" onClick={() => page(1)}>
            ›
          </button>
        )}
      </div>
    </section>
  )
}
