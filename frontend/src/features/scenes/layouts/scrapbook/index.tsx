import { useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { seeded } from '../../../../worlds/MemoryWall/wallMath'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { useRoving } from '../shared/hooks'
import { entrance, layoutAttrs, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import type { ScrapbookParams } from './params'
import styles from './Scrapbook.module.scss'

const EAGER = 4

export type Doodle = 'heart' | 'star' | 'swirl' | null

export interface PrintLook {
  /** Lean of the print, degrees, within ±tilt. */
  tilt: number
  tapeAngle: number
  /** Where its doodle sits: 0 top right, 1 bottom left. */
  corner: 0 | 1
  doodle: Doodle
  /** A little vertical scatter, in rem. */
  drop: number
}

const round = (n: number) => Math.round(n * 10) / 10 || 0

/** How a print sits on the page: the same id always gets the same look. */
export function printLook(id: string, tilt: number): PrintLook {
  const kind = seeded(id, 7)
  return {
    tilt: round((seeded(id, 4) * 2 - 1) * tilt),
    tapeAngle: round((seeded(id, 1) * 2 - 1) * 8),
    corner: seeded(id, 8) < 0.5 ? 0 : 1,
    doodle: kind < 0.3 ? 'heart' : kind < 0.55 ? 'star' : kind < 0.75 ? 'swirl' : null,
    drop: round(seeded(id, 9) * 1.5),
  }
}

/** Hand-drawn accents: plain strokes in the theme's accent colour (currentColor), no images. */
function DoodleArt({ kind }: { kind: Exclude<Doodle, null> }) {
  const path = {
    heart: 'M24 40C10 30 5 22 8 15c3-7 12-8 16 0 4-8 13-7 16 0 3 7-2 15-16 25z',
    star: 'M24 6l4.5 11.5L41 18l-9.5 8 3 12.5L24 32l-10.5 6.5 3-12.5L7 18l12.5-.5z',
    swirl: 'M10 30c0-10 8-18 17-16 8 2 9 12 2 14-5 1-7-4-4-6M30 36c6 2 11-1 12-6',
  }[kind]
  return (
    <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * Scrapbook: prints taped onto a textured page at slight, seeded angles, handwritten captions under them and a few
 * doodled hearts, stars and swirls. A print wobbles and straightens on hover or focus; under reduced motion it keeps
 * still. Tab reaches the active print, the arrows step through in story order, Enter opens. Mobile fallback: the
 * built-in names masonry; without one it is a two-column page.
 */
export default function Scrapbook({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<ScrapbookParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const endRef = useRef<HTMLDivElement>(null)
  const roving = useRoving(count)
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
        <p>The first page is still blank.</p>
      </div>
    )
  }

  return (
    <div className={styles.root} style={style} {...data} data-reduced={reduced || undefined}>
      <ul className={styles.page} aria-label="Photos" onKeyDown={onKeyDown}>
        {moments.map((moment, i) => {
          const label = photoLabel(moment, i, count)
          const look = printLook(moment.id, params.tilt)
          const vars = { '--tilt': `${look.tilt}deg`, '--tape-angle': `${look.tapeAngle}deg`, '--drop': `${look.drop}rem` } as CSSProperties
          return (
            <m.li key={moment.id} className={styles.item} style={vars} {...entrance(params.entranceAnimation, reduced, i)}>
              <button
                ref={roving.register(i)}
                type="button"
                className={styles.print}
                tabIndex={roving.tabIndex(i)}
                onFocus={() => roving.setActive(i)}
                onClick={() => onOpenPhoto(i)}
                aria-label={`Open ${label}`}
              >
                <ProgressiveImage media={moment.media} alt={label} priority={i < EAGER} sizes="(min-width: 820px) 18rem, 45vw" />
                {moment.caption && params.captionPosition !== 'hidden' && (
                  <span className={styles.caption} aria-hidden="true">
                    {moment.caption}
                  </span>
                )}
                {params.tape && <span className={styles.tape} aria-hidden="true" />}
              </button>
              {params.doodles && look.doodle && (
                <span className={styles.doodle} data-corner={look.corner}>
                  <DoodleArt kind={look.doodle} />
                </span>
              )}
            </m.li>
          )
        })}
      </ul>
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}
