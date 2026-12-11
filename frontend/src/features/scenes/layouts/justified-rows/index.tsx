import { useMemo, useRef, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { aspectOf, uncroppedAttrs } from '../shared/fit'
import { useElementWidth, useRoving } from '../shared/hooks'
import { entrance, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import { ShapedPhoto } from '../shared/ShapedPhoto'
import type { JustifiedRowsParams } from './params'
import styles from './JustifiedRows.module.scss'

const EAGER = 4
/** Flex shares are aspects times this: grows that add up to less than 1 would leave part of a row unfilled. */
const SHARE = 100

export interface Row {
  /** Indices into the chapter's moments, in story order. */
  indices: number[]
  /** Width left over, in the same units as the aspects: 0 for a full row, which stretches to the page. */
  spare: number
}

/**
 * Rows in story order: photos join a row until, at `target` px high, they would be at least `width` px wide. Only the
 * last row can be short; it keeps the target height instead of stretching.
 */
export function justifiedRows(aspects: readonly number[], width: number, target: number): Row[] {
  const full = Math.max(0.1, width / Math.max(1, target))
  const rows: Row[] = []
  let indices: number[] = []
  let sum = 0
  aspects.forEach((aspect, i) => {
    indices.push(i)
    sum += Number.isFinite(aspect) && aspect > 0 ? aspect : 1
    if (sum < full) return
    rows.push({ indices, spare: 0 })
    indices = []
    sum = 0
  })
  if (indices.length > 0) rows.push({ indices, spare: full - sum })
  return rows
}

/**
 * Justified rows: every photo at its own shape, rows of equal height filling the width. The widths are flex shares of
 * the aspects, so the rows cannot overflow, whatever was measured. Tab reaches the active photo, the arrows step
 * through in order. Mobile fallback: none (a phone gets one or two photos a row).
 */
export default function JustifiedRows({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<JustifiedRowsParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const rootRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const width = useElementWidth(rootRef)
  const roving = useRoving(count)
  const rows = useMemo(() => justifiedRows(moments.map((moment) => aspectOf(moment.media)), width, params.rowHeight), [moments, width, params.rowHeight])
  const { style, data } = uncroppedAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useOnVisible(endRef, finish)

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = stepIndex(e.key, roving.active, count)
    if (target === null) return
    e.preventDefault()
    roving.focus(target)
  }

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>The first row is still waiting for its photos.</p>
      </div>
    )
  }

  return (
    <div ref={rootRef} className={styles.root} style={style} {...data} data-reduced={reduced || undefined}>
      <div className={styles.rows} role="list" aria-label="Photos" onKeyDown={onKeyDown}>
        {rows.map((row) => (
          <div key={row.indices[0]} role="none" className={styles.row}>
            {row.indices.map((i) => {
              const moment = moments[i]!
              const label = photoLabel(moment, i, count)
              return (
                <m.div
                  key={moment.id}
                  role="listitem"
                  aria-posinset={i + 1}
                  aria-setsize={count}
                  className={styles.item}
                  style={{ flexGrow: aspectOf(moment.media) * SHARE }}
                  {...entrance(params.entranceAnimation, reduced, i)}
                >
                  <button
                    ref={roving.register(i)}
                    type="button"
                    className={styles.card}
                    tabIndex={roving.tabIndex(i)}
                    onFocus={() => roving.setActive(i)}
                    onClick={() => onOpenPhoto(i)}
                    aria-label={`Open ${label}`}
                  >
                    <ShapedPhoto media={moment.media} alt={label} priority={i < EAGER} sizes="(min-width: 900px) 40vw, 100vw" />
                    {moment.caption && params.captionPosition !== 'hidden' && (
                      <span className={styles.caption} aria-hidden="true">
                        {moment.caption}
                      </span>
                    )}
                  </button>
                </m.div>
              )
            })}
            {row.spare > 0 && <span className={styles.spare} style={{ flexGrow: row.spare * SHARE }} aria-hidden="true" />}
          </div>
        ))}
      </div>
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}
