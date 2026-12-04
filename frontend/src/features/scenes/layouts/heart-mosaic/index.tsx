import { useMemo, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { useOnVisible } from '../../../world/useOnVisible'
import Masonry from '../masonry/index'
import { MASONRY_DEFAULTS } from '../masonry/params'
import type { SceneLayoutProps } from '../registry'
import { useRoving } from '../shared/hooks'
import { entrance, layoutAttrs, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import { heartGrid, spreadOver } from './heart'
import type { HeartMosaicParams } from './params'
import styles from './HeartMosaic.module.scss'

/** More photos than this and the cells get too small to read: masonry instead. */
export const MAX_HEART_PHOTOS = 120
const EAGER = 6

/**
 * Heart mosaic: the photos as tiles of a heart, the cells of the smallest square grid whose centres fall inside a
 * heart curve, in reading order (story order). The photos spread evenly over the cells, in reading order; the cells between stay as soft tiles of the theme accent, so
 * the heart keeps its shape. Fewer than `minPhotos` (or more than MAX_HEART_PHOTOS) draws masonry instead. Tab
 * reaches the active photo, the arrows step through in order, Enter opens. Mobile fallback: the built-in names
 * masonry; without one the heart just gets smaller.
 */
export default function HeartMosaic(props: SceneLayoutProps<HeartMosaicParams>) {
  const count = props.world.moments.length
  if (count > 0 && (count < props.params.minPhotos || count > MAX_HEART_PHOTOS)) {
    return <Masonry {...props} params={MASONRY_DEFAULTS} />
  }
  return <Heart {...props} />
}

function Heart({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<HeartMosaicParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const endRef = useRef<HTMLDivElement>(null)
  const roving = useRoving(count)
  const grid = useMemo(() => heartGrid(count), [count])
  // cell -> photo: the photos spread over the heart in reading order, the cells between stay spare
  const photoAt = useMemo(() => new Map(spreadOver(grid.cells.length, count).map((cell, k) => [cell, k])), [grid, count])
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useOnVisible(endRef, finish)

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const target = stepIndex(e.key, roving.active, count)
    if (target === null) return
    e.preventDefault()
    roving.focus(target)
  }

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>The heart is still waiting for its photos.</p>
      </div>
    )
  }

  const place = (cell: { col: number; row: number }) => ({ gridColumn: cell.col + 1, gridRow: cell.row + 1 })
  const cellSizes = `(min-width: 820px) ${Math.ceil(44 / grid.size)}rem, ${Math.ceil(100 / grid.size)}vw`

  return (
    <div className={styles.root} style={{ ...style, '--heart-size': grid.size } as CSSProperties} {...data} data-reduced={reduced || undefined}>
      <ul className={styles.heart} aria-label="Photos" onKeyDown={onKeyDown}>
        {grid.cells.map((cell, c) => {
          const k = photoAt.get(c)
          const moment = k === undefined ? undefined : moments[k]
          if (!moment || k === undefined) return <li key={`spare-${c}`} className={styles.spare} style={place(cell)} aria-hidden="true" />
          const label = photoLabel(moment, k, count)
          return (
            <m.li key={moment.id} className={styles.cell} style={place(cell)} {...entrance(params.entranceAnimation, reduced, k)}>
              <button
                ref={roving.register(k)}
                type="button"
                className={styles.card}
                tabIndex={roving.tabIndex(k)}
                onFocus={() => roving.setActive(k)}
                onClick={() => onOpenPhoto(k)}
                aria-label={`Open ${label}`}
              >
                <ProgressiveImage media={moment.media} alt={label} priority={k < EAGER} className={styles.img} sizes={cellSizes} />
              </button>
            </m.li>
          )
        })}
      </ul>
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}
