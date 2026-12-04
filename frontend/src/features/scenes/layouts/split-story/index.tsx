import { useEffect, useId, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { formatDay } from '../../../story/format'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { useRoving } from '../shared/hooks'
import { layoutAttrs, momentDay, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import type { SplitStoryParams } from './params'
import styles from './SplitStory.module.scss'

/** The band of the view where a story step counts as the one being read. */
export const READING_BAND = '-42% 0px -42% 0px'

/**
 * Split story: the photo of the step being read stays pinned on one side while the story scrolls by on the other.
 * Which step is read comes from an IntersectionObserver on the steps (no scroll handlers); keyboard focus on a step
 * makes it the one shown too. Each step is a button that opens its photo; Tab reaches the active one, Up/Down step.
 * Only the pinned photo on show is mounted on a wide screen (the inline ones are not displayed, so not loaded). On a
 * phone the steps become stacked cards with their photo inline. Mobile fallback: the built-in names timeline.
 */
export default function SplitStory({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<SplitStoryParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const stepsRef = useRef<HTMLOListElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const roving = useRoving(count)
  const { setActive } = roving
  const idBase = useId()
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useOnVisible(endRef, finish)

  useEffect(() => {
    const list = stepsRef.current
    if (!list || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        const reading = entries.filter((e) => e.isIntersecting).map((e) => Number((e.target as HTMLElement).dataset.step))
        if (reading.length > 0) setActive(Math.max(...reading))
      },
      { rootMargin: READING_BAND },
    )
    list.querySelectorAll('[data-step]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [count, setActive])

  const onKeyDown = (e: KeyboardEvent<HTMLOListElement>) => {
    const target = stepIndex(e.key, roving.active, count)
    if (target === null) return
    e.preventDefault()
    roving.focus(target)
  }

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>The story is still being written.</p>
      </div>
    )
  }

  const shown = moments[roving.active]!
  const shownLabel = photoLabel(shown, roving.active, count)

  return (
    <div
      className={styles.root}
      style={{ ...style, '--split-ratio': params.ratio } as CSSProperties}
      {...data}
      data-side={params.imageSide}
      data-reduced={reduced || undefined}
    >
      <div className={styles.pinned}>
        <AnimatePresence initial={false}>
          <m.button
            key={shown.id}
            type="button"
            className={styles.pinnedPhoto}
            tabIndex={-1}
            aria-label={`Open ${shownLabel}`}
            onClick={() => onOpenPhoto(roving.active)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.7 }}
          >
            <ProgressiveImage media={shown.media} alt={shownLabel} className={styles.img} sizes="(min-width: 820px) 55vw, 1px" />
          </m.button>
        </AnimatePresence>
      </div>
      <ol ref={stepsRef} className={styles.steps} onKeyDown={onKeyDown}>
        {moments.map((moment, i) => {
          const label = photoLabel(moment, i, count)
          const day = formatDay(momentDay(moment))
          // the button is named "Open <caption>"; its date, place and note are its description, so they are announced
          const dayId = `${idBase}-day-${i}`
          const placeId = `${idBase}-place-${i}`
          const noteId = `${idBase}-note-${i}`
          const described = [day && dayId, moment.place && placeId, moment.note && noteId].filter(Boolean).join(' ') || undefined
          return (
            <li key={moment.id} className={styles.step} data-step={i} data-active={roving.active === i || undefined}>
              <button
                ref={roving.register(i)}
                type="button"
                className={styles.card}
                tabIndex={roving.tabIndex(i)}
                onFocus={() => roving.setActive(i)}
                onClick={() => onOpenPhoto(i)}
                aria-label={`Open ${label}`}
                aria-describedby={described}
              >
                <span className={styles.inline}>
                  <ProgressiveImage media={moment.media} alt={label} sizes="(max-width: 819px) 92vw, 1px" />
                </span>
                {(day || moment.place) && (
                  <span className={styles.day}>
                    {day && <span id={dayId}>{day}</span>}
                    {day && moment.place && ' · '}
                    {moment.place && <span id={placeId}>{moment.place}</span>}
                  </span>
                )}
                {moment.caption && params.captionPosition !== 'hidden' && <span className={styles.caption}>{moment.caption}</span>}
                {moment.note && (
                  <span id={noteId} className={styles.note}>
                    {moment.note}
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ol>
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}
