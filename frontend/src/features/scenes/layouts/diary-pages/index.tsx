import { useMemo, useRef, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { formatDay } from '../../../story/format'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { aspectOf, uncroppedAttrs } from '../shared/fit'
import { chunk } from '../shared/groups'
import { useRoving } from '../shared/hooks'
import { entrance, momentDay, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import { ShapedPhoto } from '../shared/ShapedPhoto'
import type { DiaryPagesParams } from './params'
import styles from './DiaryPages.module.scss'

const EAGER = 2

/**
 * Diary pages: sheets of ruled paper, a few entries on each: the day and place, the photo, then the words about it.
 * Tab reaches the active photo, the arrows step through in order. Mobile fallback: none (it is one column).
 */
export default function DiaryPages({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<DiaryPagesParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const endRef = useRef<HTMLDivElement>(null)
  const roving = useRoving(count)
  const pages = useMemo(() => chunk(count, params.perPage), [count, params.perPage])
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
        <p>The first page of this diary is still blank.</p>
      </div>
    )
  }

  return (
    <div className={styles.root} style={style} {...data} data-reduced={reduced || undefined} onKeyDown={onKeyDown}>
      {pages.map((page, p) => (
        <m.section
          key={page.key}
          className={styles.page}
          data-page
          data-ruled={params.ruled || undefined}
          aria-label={`Page ${p + 1} of ${pages.length}`}
          {...entrance(params.entranceAnimation, reduced)}
        >
          {page.indices.map((i) => {
            const moment = moments[i]!
            const label = photoLabel(moment, i, count)
            const meta = [formatDay(momentDay(moment)), moment.place].filter(Boolean).join(' · ')
            return (
              <article key={moment.id} className={styles.entry}>
                {meta && <p className={styles.date}>{meta}</p>}
                <button
                  ref={roving.register(i)}
                  type="button"
                  className={styles.card}
                  tabIndex={roving.tabIndex(i)}
                  onFocus={() => roving.setActive(i)}
                  onClick={() => onOpenPhoto(i)}
                  aria-label={`Open ${label}`}
                >
                  <ShapedPhoto media={moment.media} alt={label} priority={i < EAGER} width={`min(100%, calc(24rem * ${aspectOf(moment.media)}))`} sizes="(min-width: 640px) 32rem, 85vw" />
                </button>
                {moment.caption && params.captionPosition !== 'hidden' && <p className={styles.words}>{moment.caption}</p>}
                {moment.note && <p className={styles.note}>{moment.note}</p>}
              </article>
            )
          })}
          <p className={styles.number} aria-hidden="true">
            {p + 1}
          </p>
        </m.section>
      ))}
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}
