import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import type { SceneLayoutProps } from '../registry'
import { HORIZONTAL, layoutAttrs, photoLabel, stepIndex, endSwipe, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import type { CoverflowParams } from './params'
import styles from './Coverflow.module.scss'

/** Covers mounted on each side of the active one: the decode cap (at most nine photos at once). */
export const REACH = 4

export interface CoverPose {
  /** Sideways shift, % of a cover's width. */
  x: number
  rotateY: number
  /** Depth, px (negative is further away). */
  z: number
  zIndex: number
}

/** Where the cover `offset` places from the active one sits; flat (no turn, no depth) under reduced motion. */
export function coverPose(offset: number, angle: number, depth: number, reduced: boolean): CoverPose {
  const side = Math.sign(offset)
  const far = Math.abs(offset)
  const zIndex = 100 - far
  if (offset === 0) return { x: 0, rotateY: 0, z: 0, zIndex }
  if (reduced) return { x: offset * 105, rotateY: 0, z: 0, zIndex }
  return { x: side * (55 + (far - 1) * 32), rotateY: -side * angle, z: -depth - (far - 1) * depth * 0.35, zIndex }
}

/**
 * Coverflow: the photos as covers on a 3D shelf, the active one facing out, the others turned away on each side.
 * Arrows, the Left/Right keys and a sideways drag move along; a press on a side cover brings it to the front, a
 * press on the front one opens it. Reduced motion: a flat row that changes at once. Mobile fallback: the built-in
 * names netflix-rows, a swipe row with scroll snap.
 */
export default function Coverflow({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<CoverflowParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const [index, setIndex] = useState(0)
  const stageRef = useRef<HTMLDivElement>(null)
  const refocus = useRef(false)
  const dragged = useRef(false)
  const last = count - 1
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useEffect(() => {
    if (count > 0 && index === last) finish()
  }, [count, index, last, finish])
  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    stageRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.focus()
  }, [index])

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>The shelf is waiting for its first cover.</p>
      </div>
    )
  }

  const go = (target: number) => {
    const i = Math.min(last, Math.max(0, target))
    if (i === index) return
    refocus.current = !!stageRef.current?.contains(document.activeElement)
    setIndex(i)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const target = stepIndex(e.key, index, count, HORIZONTAL)
    if (target === null) return
    e.preventDefault()
    go(target)
  }


  const from = Math.max(0, index - REACH)
  const shown = moments.slice(from, Math.min(count, index + REACH + 1))
  const active = moments[index]!
  const caption = active.caption && params.captionPosition !== 'hidden' ? active.caption : null

  return (
    <section className={styles.root} style={style} {...data} data-reduced={reduced || undefined} aria-roledescription="carousel" aria-label="Photos" onKeyDown={onKeyDown}>
      <m.div
        ref={stageRef}
        className={styles.stage}
        drag="x"
        dragSnapToOrigin
        dragElastic={0.2}
        dragConstraints={{ left: 0, right: 0 }}
        onDragStart={() => {
          dragged.current = true
        }}
        onDragEnd={(_, info) => endSwipe(info, dragged, (step) => go(index + step))}
      >
        {shown.map((moment, k) => {
          const i = from + k
          const offset = i - index
          const pose = coverPose(offset, params.angle, params.depth, reduced)
          const label = photoLabel(moment, i, count)
          return (
            <m.button
              key={moment.id}
              type="button"
              className={styles.cover}
              data-index={i}
              data-front={offset === 0 || undefined}
              tabIndex={offset === 0 ? 0 : -1}
              aria-label={offset === 0 ? `Open ${label}` : `Show ${label}`}
              // the outermost covers are fading out of reach: not pressable
              style={{ zIndex: pose.zIndex, pointerEvents: Math.abs(offset) === REACH ? 'none' : undefined }}
              initial={false}
              animate={{ x: `${pose.x}%`, rotateY: pose.rotateY, z: pose.z, opacity: Math.abs(offset) === REACH ? 0 : 1 }}
              transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 32 }}
              onClick={() => {
                // a drag that ends over a cover is not a press
                if (dragged.current) {
                  dragged.current = false
                  return
                }
                if (offset === 0) onOpenPhoto(i)
                else go(i)
              }}
            >
              <span className={styles.photo}>
                <ProgressiveImage media={moment.media} alt={label} priority={Math.abs(offset) <= 1} className={styles.img} sizes="(min-width: 820px) 20rem, 60vw" />
              </span>
            </m.button>
          )
        })}
      </m.div>
      {params.captionPosition !== 'hidden' && (
        // under the shelf whatever the position: an overlay would sit on a turning cover
        <p className={styles.caption} aria-hidden="true">
          {caption}
        </p>
      )}
      <div className={styles.controls}>
        <button type="button" className={styles.control} onClick={() => go(index - 1)} aria-disabled={index === 0 || undefined} aria-label="Previous cover">
          ‹
        </button>
        <span className={styles.count} aria-live="polite">
          {index + 1} of {count}
        </span>
        <button type="button" className={styles.control} onClick={() => go(index + 1)} aria-disabled={index === last || undefined} aria-label="Next cover">
          ›
        </button>
      </div>
    </section>
  )
}
