import { useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { formatDay } from '../../../story/format'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { useRoving } from '../shared/hooks'
import { layoutAttrs, momentDay, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import type { ParallaxScrollParams } from './params'
import styles from './ParallaxScroll.module.scss'

const EAGER = 2
/** The three depths a photo can sit at, back to front: how far (px, at depth 1) it drifts across the view. */
const LAYER_DRIFT = [60, 140, 220] as const

/** The drift (px) of item `index`'s photo and its caption: layers cycle, the caption drifts against its photo. */
export function driftOf(index: number, depth: number): { photo: number; caption: number } {
  const photo = Math.round(LAYER_DRIFT[index % LAYER_DRIFT.length]! * depth)
  return { photo, caption: Math.round(-photo * 0.5) || 0 }
}

/**
 * Parallax scroll: big photos and their captions at different depths, drifting apart as they pass through the view.
 * The drift is a CSS scroll-driven animation (`animation-timeline: view()`), so there is no scroll handler at all;
 * where the browser has none, or under reduced motion, everything simply sits still. Tab reaches the active photo,
 * Up/Down step, Enter opens. Mobile fallback: none (it is one column, the drift just gets smaller).
 */
export default function ParallaxScroll({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<ParallaxScrollParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const endRef = useRef<HTMLDivElement>(null)
  const roving = useRoving(count)
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useOnVisible(endRef, finish)

  const onKeyDown = (e: KeyboardEvent<HTMLOListElement>) => {
    const target = stepIndex(e.key, roving.active, count)
    if (target === null) return
    e.preventDefault()
    roving.focus(target)
  }

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>The layers are still settling.</p>
      </div>
    )
  }

  return (
    <div className={styles.root} style={style} {...data} data-reduced={reduced || undefined}>
      <ol className={styles.list} onKeyDown={onKeyDown}>
        {moments.map((moment, i) => {
          const label = photoLabel(moment, i, count)
          const drift = driftOf(i, reduced ? 0 : params.depth)
          const day = formatDay(momentDay(moment))
          const vars = { '--drift-photo': drift.photo, '--drift-caption': drift.caption } as CSSProperties
          return (
            <li key={moment.id} className={styles.item} data-flip={i % 2 === 1 || undefined} style={vars}>
              <button
                ref={roving.register(i)}
                type="button"
                className={styles.photo}
                tabIndex={roving.tabIndex(i)}
                onFocus={() => roving.setActive(i)}
                onClick={() => onOpenPhoto(i)}
                aria-label={`Open ${label}`}
              >
                <ProgressiveImage media={moment.media} alt={label} priority={i < EAGER} sizes="(min-width: 820px) 40rem, 92vw" />
              </button>
              {params.captionPosition !== 'hidden' && (moment.caption || day) && (
                <div className={styles.copy} aria-hidden="true">
                  {day && <p className={styles.day}>{day}</p>}
                  {moment.caption && <p className={styles.caption}>{moment.caption}</p>}
                </div>
              )}
            </li>
          )
        })}
      </ol>
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}
