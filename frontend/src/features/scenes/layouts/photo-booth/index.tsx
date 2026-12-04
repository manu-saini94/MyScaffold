import { useMemo, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { seeded } from '../../../../worlds/MemoryWall/wallMath'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { chunk } from '../shared/groups'
import { useRoving } from '../shared/hooks'
import { entrance, layoutAttrs, momentDay, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import type { PhotoBoothParams } from './params'
import styles from './PhotoBooth.module.scss'

/** Photos eager on the first screen: the first strip and a half. */
const EAGER = 6

/** The story cut into strips of `perStrip` photo indices, in order; the last strip may be shorter. */
export function boothStrips(count: number, perStrip: number): number[][] {
  return chunk(count, perStrip).map((g) => g.indices)
}

/** "3 Feb 2024" for a YYYY-MM-DD day, in the visitor's locale: short enough for a strip's footer. */
export function shortDay(day: string | null, locale?: string): string | null {
  const [y, mo, d] = day ? day.split('-').map(Number) : []
  if (!y || !mo || !d) return null
  return new Date(Date.UTC(y, mo - 1, d)).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** How far a strip leans, in degrees within ±tilt: the same strip always leans the same way. */
export function stripTilt(id: string, tilt: number): number {
  return Math.round((seeded(id, 5) * 2 - 1) * tilt * 10) / 10 || 0
}

/**
 * Photo booth: the photos in vertical strips of `perStrip`, printed on the theme's paper, each strip leaning a little
 * (seeded, so it is the same every visit) with the day of its first photo under it. A strip straightens on hover or
 * focus. Tab reaches the active photo, every arrow steps through the strips in story order, Enter opens. Reduced
 * motion: the strips keep their lean but never move. Mobile fallback: none; a phone shows two strips side by side.
 */
export default function PhotoBooth({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<PhotoBoothParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const endRef = useRef<HTMLDivElement>(null)
  const strips = useMemo(() => boothStrips(count, params.perStrip), [count, params.perStrip])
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
        <p>The booth is waiting for its first photo.</p>
      </div>
    )
  }

  const showCaptions = params.captionPosition !== 'hidden'

  return (
    <div className={styles.root} style={style} {...data} data-reduced={reduced || undefined}>
      <ul className={styles.strips} aria-label="Photo strips" onKeyDown={onKeyDown}>
        {strips.map((indices, s) => {
          const first = moments[indices[0]!]!
          const day = shortDay(indices.map((i) => momentDay(moments[i]!)).find((d) => d !== null) ?? null)
          return (
            <m.li
              key={first.id}
              data-strip={s}
              className={styles.item}
              style={{ '--tilt': `${stripTilt(first.id, params.tilt)}deg` } as CSSProperties}
              {...entrance(params.entranceAnimation, reduced, s)}
            >
              <div className={styles.print}>
                <ol className={styles.frames} aria-label={`Strip ${s + 1} of ${strips.length}`}>
                  {indices.map((i) => {
                    const moment = moments[i]!
                    const label = photoLabel(moment, i, count)
                    return (
                      <li key={moment.id}>
                        <button
                          ref={roving.register(i)}
                          type="button"
                          className={styles.frame}
                          tabIndex={roving.tabIndex(i)}
                          onFocus={() => roving.setActive(i)}
                          onClick={() => onOpenPhoto(i)}
                          aria-label={`Open ${label}`}
                        >
                          <span className={styles.photo}>
                            <ProgressiveImage media={moment.media} alt={label} priority={i < EAGER} className={styles.img} sizes="(min-width: 820px) 11rem, 42vw" />
                          </span>
                          {showCaptions && moment.caption && (
                            <span className={styles.caption} aria-hidden="true">
                              {moment.caption}
                            </span>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ol>
                {day && <p className={styles.footer}>{day}</p>}
              </div>
            </m.li>
          )
        })}
      </ul>
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}
