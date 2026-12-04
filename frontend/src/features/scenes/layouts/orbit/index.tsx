import { useMemo, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent } from 'react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import type { Moment } from '../../../../types/api'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { useRoving } from '../shared/hooks'
import { layoutAttrs, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import { useNarrowViewport } from '../useNarrowViewport'
import type { OrbitParams } from './params'
import styles from './Orbit.module.scss'

/** Photos each ring holds: one ring, or an inner and an outer; a phone gets one smaller ring. */
const ONE_RING = 10
const TWO_RINGS = [6, 12] as const
const NARROW_RING = 8
/** Ring radii in % of the stage width: a single ring, or the inner and outer of two. */
const RING_RADIUS = { single: 34, inner: 27, outer: 42 } as const

export interface OrbitPlan {
  /** Index of the photo at the centre: the first favourite, else the first photo. */
  hero: number
  /** Indices on each ring, in story order, each with its angle in degrees. */
  rings: { index: number; angle: number }[][]
  /** Indices that do not fit on the rings (the decode cap), shown in a row under them. */
  rest: number[]
}

/** Which photo goes where: the hero in the middle, the others around it in story order, the overflow below. */
export function planOrbit(moments: readonly Moment[], rings: number, narrow: boolean): OrbitPlan {
  const hero = Math.max(0, moments.findIndex((m) => m.favourite))
  const others = moments.map((_, i) => i).filter((i) => i !== hero)
  const sizes = narrow ? [NARROW_RING] : rings >= 2 ? [...TWO_RINGS] : [ONE_RING]
  const placed: { index: number; angle: number }[][] = []
  let from = 0
  for (const size of sizes) {
    const ring = others.slice(from, from + size)
    from += ring.length
    if (ring.length) placed.push(ring.map((index, k) => ({ index, angle: Math.round((360 / ring.length) * k * 10) / 10 })))
  }
  return { hero, rings: placed, rest: others.slice(from) }
}

/**
 * Orbit: the hero photo at the centre and the others circling it on one or two rings, the rings turning by CSS
 * rotation alone (transform, on the compositor) at `speed` turns a minute, the inner and outer the opposite way, each
 * photo kept upright. It holds while hovered or focused, while the lightbox is open, and with its pause button.
 * Tab reaches the active photo (centre first, then the rings in story order), the arrows step, Enter opens. Reduced
 * motion: the photos sit still on their rings. Mobile fallback: the built-in names card-stack; without one a single
 * smaller ring.
 */
export default function Orbit({ world, params, paused = false, onFinished, onOpenPhoto }: SceneLayoutProps<OrbitParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const narrow = useNarrowViewport()
  const finish = useFinishOnce(onFinished)
  const endRef = useRef<HTMLDivElement>(null)
  const plan = useMemo(() => planOrbit(moments, params.rings, narrow), [moments, params.rings, narrow])
  // the Tab order: centre, then the rings, in story order within each
  const order = useMemo(() => [plan.hero, ...plan.rings.flat().map((p) => p.index)].slice(0, count), [plan, count])
  const roving = useRoving(order.length)
  const rest = useRoving(plan.rest.length)
  const [userPaused, setUserPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const moving = !reduced && params.speed > 0
  const playing = moving && !userPaused && !held && !paused
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useOnVisible(endRef, finish)

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>Nothing in orbit yet.</p>
      </div>
    )
  }

  const keys = (r: ReturnType<typeof useRoving>, size: number) => (e: KeyboardEvent<HTMLElement>) => {
    const target = stepIndex(e.key, r.active, size)
    if (target === null) return
    e.preventDefault()
    r.focus(target)
  }

  const photo = (index: number, slot: number, sizes: string, className: string | undefined) => {
    const moment = moments[index]!
    const label = photoLabel(moment, index, count)
    return (
      <button
        ref={roving.register(slot)}
        type="button"
        className={className}
        tabIndex={roving.tabIndex(slot)}
        onFocus={() => roving.setActive(slot)}
        onClick={() => onOpenPhoto(index)}
        aria-label={`Open ${label}`}
      >
        <ProgressiveImage media={moment.media} alt={label} priority={slot < 7} className={styles.img} sizes={sizes} />
      </button>
    )
  }

  const duration = moving ? 60 / params.speed : 0
  const holdOff = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false)
  }

  return (
    // cardRadius here is a share of the photo (50 is a circle), as the built-in means it
    <section
      className={styles.root}
      style={{ ...style, '--orbit-radius': `${Math.min(50, params.cardRadius ?? 50)}%` } as CSSProperties}
      {...data}
      data-reduced={reduced || undefined}
      aria-label="Photos in orbit"
    >
      <div
        className={styles.stage}
        data-playing={playing}
        data-moving={moving || undefined}
        style={{ '--orbit-dur': `${duration}s` } as CSSProperties}
        onKeyDown={keys(roving, order.length)}
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={holdOff}
      >
        <div className={styles.centre}>{photo(plan.hero, 0, '(min-width: 820px) 14rem, 34vw', styles.hero)}</div>
        {plan.rings.map((ring, r) => {
          const slotBase = 1 + plan.rings.slice(0, r).reduce((n, x) => n + x.length, 0)
          return (
            <div
              key={r}
              className={styles.ring}
              data-outer={r === 1 || undefined}
              style={{ '--ring-r': plan.rings.length === 1 ? RING_RADIUS.single : r === 0 ? RING_RADIUS.inner : RING_RADIUS.outer } as CSSProperties}
            >
              {ring.map((p, k) => (
                <div key={moments[p.index]!.id} className={styles.slot} style={{ '--angle': `${p.angle}deg` } as CSSProperties}>
                  <div className={styles.upright}>{photo(p.index, slotBase + k, '(min-width: 820px) 7rem, 18vw', styles.satellite)}</div>
                </div>
              ))}
            </div>
          )
        })}
      </div>
      {moving && (
        <button type="button" className={styles.control} onClick={() => setUserPaused((v) => !v)} aria-pressed={userPaused} aria-label="Pause the orbit">
          {userPaused ? '▶' : '❚❚'}
        </button>
      )}
      {plan.rest.length > 0 && (
        <ul className={styles.rest} aria-label="More photos" onKeyDown={keys(rest, plan.rest.length)}>
          {plan.rest.map((index, k) => {
            const moment = moments[index]!
            const label = photoLabel(moment, index, count)
            return (
              <li key={moment.id}>
                <button
                  ref={rest.register(k)}
                  type="button"
                  className={styles.restPhoto}
                  tabIndex={rest.tabIndex(k)}
                  onFocus={() => rest.setActive(k)}
                  onClick={() => onOpenPhoto(index)}
                  aria-label={`Open ${label}`}
                >
                  <ProgressiveImage media={moment.media} alt={label} className={styles.img} sizes="6rem" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </section>
  )
}
