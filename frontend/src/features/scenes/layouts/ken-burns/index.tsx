import { useEffect, type CSSProperties, type KeyboardEvent } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { kenBurns, type KenBurns } from '../../../story/kenBurns'
import type { SceneLayoutProps } from '../registry'
import { HORIZONTAL, layoutAttrs, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import { useSlideshow } from '../shared/useSlideshow'
import type { KenBurnsParams } from './params'
import styles from './KenBurns.module.scss'

/** The story's pan and zoom reach about 1.15 at most; `zoom` scales it (1 is still, 1.5 the most allowed). */
const STORY_ZOOM = 1.15
const CROSSFADE_S = 1.2
const SIZES = '100vw'

/** The seeded pan and zoom of a photo, scaled to `zoom`. The pan scales with it, so the edges never show. */
export function panFor(seed: string, zoom: number): KenBurns {
  const kb = kenBurns(seed)
  const k = Math.max(0, zoom - 1) / (STORY_ZOOM - 1)
  // `|| 0` folds -0 into 0
  const s = (v: number) => Math.round((1 + (v - 1) * k) * 1000) / 1000
  const p = (v: number) => Math.round(v * k * 1000) / 1000 || 0
  return { s0: s(kb.s0), s1: s(kb.s1), x0: p(kb.x0), y0: p(kb.y0), x1: p(kb.x1), y1: p(kb.y1) }
}

/**
 * Ken Burns: one photo at a time, full width, in a slow pan and zoom, crossfading to the next every `intervalMs`
 * while `autoplay` is on (it holds while hovered or focused, while the lightbox is open, and on the last photo). Prev/next buttons and the
 * Left/Right keys step through; Enter or Space on the photo opens it. Reduced motion: a still photo, a short
 * crossfade and no autoplay, stepped by hand. The photo on show is mounted, plus any still fading out (each
 * gone after its crossfade), and the next one is warmed. Mobile fallback: none (it fills a phone well).
 */
export default function KenBurnsLayout({ world, params, paused = false, onFinished, onOpenPhoto }: SceneLayoutProps<KenBurnsParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const { index, last, go, auto, playing, userPaused, togglePause, holdProps, rootRef, live } = useSlideshow({ moments, autoplay: params.autoplay, intervalMs: params.intervalMs, reduced, paused, sizes: SIZES })
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)

  useEffect(() => {
    if (count > 0 && index === last) finish()
  }, [count, index, last, finish])

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>The slideshow is waiting for its first photo.</p>
      </div>
    )
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = stepIndex(e.key, index, count, HORIZONTAL)
    if (target === null) return
    e.preventDefault()
    go(target)
  }

  const moment = moments[index]!
  const label = photoLabel(moment, index, count)
  const pan = panFor(moment.id, params.zoom)
  const panStyle = {
    '--kb-s0': pan.s0,
    '--kb-s1': pan.s1,
    '--kb-x0': `${pan.x0}%`,
    '--kb-y0': `${pan.y0}%`,
    '--kb-x1': `${pan.x1}%`,
    '--kb-y1': `${pan.y1}%`,
    '--kb-dur': `${params.intervalMs + CROSSFADE_S * 1000}ms`,
  } as CSSProperties
  const caption = moment.caption && params.captionPosition !== 'hidden' ? moment.caption : null

  return (
    <section
      ref={rootRef}
      className={styles.root}
      style={style}
      {...data}
      data-reduced={reduced || undefined}
      aria-roledescription="slideshow"
      aria-label="Photos"
      onKeyDown={onKeyDown}
      {...holdProps}
    >
      <div className={styles.stage}>
        <AnimatePresence initial={false}>
          <m.button
            key={moment.id}
            type="button"
            className={styles.slide}
            data-slide={index}
            aria-label={`Open ${label}`}
            onClick={() => onOpenPhoto(index)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.35 : CROSSFADE_S, ease: 'easeInOut' }}
          >
            <span className={reduced ? styles.still : styles.pan} style={reduced ? undefined : panStyle} data-paused={playing ? undefined : ''}>
              <ProgressiveImage media={moment.media} alt={label} priority sizes={SIZES} className={styles.img} />
            </span>
          </m.button>
        </AnimatePresence>
        {caption && params.captionPosition === 'overlay' && (
          <m.p
            key={`caption-${moment.id}`}
            className={styles.overlayCaption}
            initial={params.captionStyle === 'static' || reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            aria-hidden="true"
          >
            {caption}
          </m.p>
        )}
      </div>
      {caption && params.captionPosition !== 'overlay' && (
        <p className={styles.caption} aria-hidden="true">
          {caption}
        </p>
      )}
      <div className={styles.controls}>
        <button type="button" className={styles.control} onClick={() => go(index - 1)} aria-disabled={index === 0 || undefined} aria-label="Previous photo">
          ‹
        </button>
        {auto && (
          <button type="button" className={styles.control} onClick={togglePause} aria-pressed={userPaused} aria-label="Pause slideshow">
            {userPaused ? '▶' : '❚❚'}
          </button>
        )}
        <span className={styles.count} aria-live={live}>
          {index + 1} of {count}
        </span>
        <button type="button" className={styles.control} onClick={() => go(index + 1)} aria-disabled={index === last || undefined} aria-label="Next photo">
          ›
        </button>
      </div>
    </section>
  )
}
