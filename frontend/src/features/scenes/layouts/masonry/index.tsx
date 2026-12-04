import { useMemo, useRef, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import type { Moment } from '../../../../types/api'
import { masonry } from '../../../../worlds/MemoryWall/wallMath'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { useElementWidth, useRoving } from '../shared/hooks'
import { entrance, HORIZONTAL, layoutAttrs, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import type { MasonryParams } from './params'
import styles from './Masonry.module.scss'

/** Photos eager on the first screen; the rest load lazily as they near the view. */
const EAGER = 4

/** Columns for a `width` px wide layout: the param on wide screens, fewer on narrow ones, never more than photos. */
export function masonryColumns(width: number, wanted: number, photos: number): number {
  const fit = width < 560 ? 2 : width < 900 ? 3 : wanted
  return Math.max(1, Math.min(wanted, fit, photos))
}

const aspectOf = ({ media }: Moment) => (media.width && media.height ? media.width / media.height : 1)

/** Where `index` sits: its column and its row in that column. */
function cellOf(columns: number[][], index: number): [number, number] {
  for (let c = 0; c < columns.length; c++) {
    const r = columns[c]!.indexOf(index)
    if (r >= 0) return [c, r]
  }
  return [0, 0]
}

/**
 * Masonry: photos at their own shape in balanced columns (each goes to the shortest). Tab reaches the active photo;
 * Left/Right go back and forth in story order, Up/Down move within a column. Mobile fallback: none (it is one).
 */
export default function Masonry({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<MasonryParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const rootRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const width = useElementWidth(rootRef)
  const cols = masonryColumns(width, params.columns, count)
  const extra = params.captionPosition === 'below' ? 0.16 : 0
  const columns = useMemo(() => masonry(moments.map(aspectOf), cols, extra), [moments, cols, extra])
  const roving = useRoving(count)
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useOnVisible(endRef, finish)

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let target = stepIndex(e.key, roving.active, count, HORIZONTAL)
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const [c, r] = cellOf(columns, roving.active)
      target = columns[c]![e.key === 'ArrowUp' ? r - 1 : r + 1] ?? roving.active
    }
    if (target === null) return
    e.preventDefault()
    roving.focus(target)
  }

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>No photos here yet.</p>
      </div>
    )
  }

  return (
    <div ref={rootRef} className={styles.root} style={style} {...data} data-reduced={reduced || undefined}>
      <div
        className={styles.columns}
        role="list"
        aria-label="Photos"
        style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
        onKeyDown={onKeyDown}
      >
        {columns.map((indices, c) => (
          <div key={c} role="none" className={styles.column}>
            {indices.map((i, row) => {
              const moment = moments[i]!
              const label = photoLabel(moment, i, count)
              return (
                <m.div
                  key={moment.id}
                  role="listitem"
                  aria-posinset={i + 1}
                  aria-setsize={count}
                  className={styles.item}
                  {...entrance(params.entranceAnimation, reduced, row * columns.length + c)}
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
                    <span className={styles.photo}>
                      <ProgressiveImage
                        media={moment.media}
                        alt={label}
                        priority={i < EAGER}
                        sizes={`(min-width: 900px) ${Math.round(100 / columns.length)}vw, 50vw`}
                      />
                    </span>
                    {moment.caption && params.captionPosition !== 'hidden' && (
                      <span className={styles.caption} aria-hidden="true">
                        {moment.caption}
                      </span>
                    )}
                  </button>
                </m.div>
              )
            })}
          </div>
        ))}
      </div>
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}
