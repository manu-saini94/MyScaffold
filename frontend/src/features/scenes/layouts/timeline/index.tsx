import { useMemo, useRef, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { formatDay } from '../../../story/format'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { groupByPeriod, type PhotoGroup } from '../shared/groups'
import { useRoving } from '../shared/hooks'
import { entrance, layoutAttrs, momentDay, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import type { TimelineParams } from './params'
import styles from './Timeline.module.scss'

const EAGER = 3

/** Which side of the spine item `index` sits on, on a wide screen. */
export function sideOf(side: TimelineParams['side'], index: number): 'start' | 'end' {
  if (side === 'left') return 'start'
  if (side === 'right') return 'end'
  return index % 2 === 0 ? 'start' : 'end'
}

/**
 * Timeline: a vertical spine with the photos, their dates and captions along it, a heading for each month or year.
 * On a wide screen the cards alternate (or keep to one side); on a phone it is a single column. Tab reaches the
 * active photo, the arrows step through them in order, Enter opens one. Mobile fallback: none (it is one column).
 */
export default function Timeline({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<TimelineParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const endRef = useRef<HTMLDivElement>(null)
  const roving = useRoving(count)
  const groups = useMemo<PhotoGroup[]>(
    () => (params.groupBy === 'none' ? [{ key: 'all', label: null, indices: moments.map((_, i) => i) }] : groupByPeriod(moments, params.groupBy)),
    [moments, params.groupBy],
  )
  const { style, data } = layoutAttrs(params)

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
        <p>The first date on this timeline is still to come.</p>
      </div>
    )
  }

  return (
    <div className={styles.root} style={style} {...data} data-reduced={reduced || undefined} onKeyDown={onKeyDown}>
      {groups.map((group) => (
        <section key={group.key} className={styles.group} aria-label={group.label ?? undefined}>
          {group.label && <h2 className={styles.period}>{group.label}</h2>}
          <ol className={styles.list}>
            {group.indices.map((i) => {
              const moment = moments[i]!
              const label = photoLabel(moment, i, count)
              const day = formatDay(momentDay(moment))
              const meta = [day, moment.place].filter(Boolean).join(' · ')
              return (
                <m.li key={moment.id} className={styles.item} data-side={sideOf(params.side, i)} {...entrance(params.entranceAnimation, reduced)}>
                  <span className={styles.dot} aria-hidden="true" />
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
                      <ProgressiveImage media={moment.media} alt={label} priority={i < EAGER} sizes="(min-width: 820px) 28rem, 85vw" />
                    </span>
                  </button>
                  <div className={styles.text}>
                    {meta && <p className={styles.meta}>{meta}</p>}
                    {moment.caption && params.captionPosition !== 'hidden' && <p className={styles.caption}>{moment.caption}</p>}
                  </div>
                </m.li>
              )
            })}
          </ol>
        </section>
      ))}
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}
