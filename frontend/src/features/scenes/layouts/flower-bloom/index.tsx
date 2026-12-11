import { useMemo, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { aspectOf, uncroppedAttrs } from '../shared/fit'
import { chunk } from '../shared/groups'
import { useRoving } from '../shared/hooks'
import { entrance, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import { ShapedPhoto } from '../shared/ShapedPhoto'
import type { FlowerBloomParams } from './params'
import styles from './FlowerBloom.module.scss'

const EAGER = 7
/** From the flower's middle to a petal's, in % of the flower (the slots are 28% squares, FlowerBloom.module.scss). */
const REACH = 35

/** The photos of each flower, in story order: a centre and up to `petals` around it. */
export function flowers(count: number, petals: number): number[][] {
  return chunk(count, petals + 1).map((group) => group.indices)
}

/** Where `n` petals sit, as % of the flower: evenly round the centre, from the top (two sit left and right). */
export function petalSpots(n: number): { x: number; y: number; turn: number }[] {
  const start = n === 2 ? 180 : -90
  return Array.from({ length: n }, (_, k) => {
    const turn = start + (k * 360) / n
    const rad = (turn * Math.PI) / 180
    return { x: 50 + REACH * Math.cos(rad), y: 50 + REACH * Math.sin(rad), turn: turn + 90 }
  })
}

const CENTRE = { x: 50, y: 50, turn: 0 }

/**
 * Flower bloom: photos as flowers, one in the middle and the rest on the petals round it. The petal shapes lie behind
 * the photos, which stay upright and whole. Tab reaches the active photo, the arrows step through in order. Mobile
 * fallback: none (the flower scales with the screen).
 */
export default function FlowerBloom({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<FlowerBloomParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const endRef = useRef<HTMLDivElement>(null)
  const roving = useRoving(count)
  const blooms = useMemo(() => flowers(count, params.petals), [count, params.petals])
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
        <p>This flower has not opened yet.</p>
      </div>
    )
  }

  return (
    <div className={styles.root} style={style} {...data} data-reduced={reduced || undefined} onKeyDown={onKeyDown}>
      {blooms.map((indices, f) => {
        const spots = [CENTRE, ...petalSpots(indices.length - 1)]
        return (
          <ul key={indices[0]} className={styles.flower} data-single={indices.length === 1 || undefined} aria-label={`Flower ${f + 1} of ${blooms.length}`}>
            {indices.map((i, k) => {
              const moment = moments[i]!
              const label = photoLabel(moment, i, count)
              const spot = spots[k]!
              const place = { left: `${spot.x}%`, top: `${spot.y}%`, '--petal-turn': `${spot.turn}deg` } as CSSProperties
              return (
                <li key={moment.id} className={styles.slot} data-centre={k === 0 || undefined} style={place}>
                  <m.div className={styles.petal} {...entrance(params.entranceAnimation, reduced, k)}>
                    <button
                      ref={roving.register(i)}
                      type="button"
                      className={styles.card}
                      tabIndex={roving.tabIndex(i)}
                      onFocus={() => roving.setActive(i)}
                      onClick={() => onOpenPhoto(i)}
                      aria-label={`Open ${label}`}
                    >
                      <ShapedPhoto media={moment.media} alt={label} priority={i < EAGER} width={`${Math.min(1, aspectOf(moment.media)) * 100}%`} sizes="(min-width: 640px) 12rem, 30vw" />
                    </button>
                  </m.div>
                  {moment.caption && params.captionPosition !== 'hidden' && (
                    <span className={styles.caption} aria-hidden="true">
                      {moment.caption}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        )
      })}
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}
