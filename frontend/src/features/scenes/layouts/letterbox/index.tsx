import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import type { SceneLayoutProps } from '../registry'
import { HORIZONTAL, layoutAttrs, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import { useSlideshow } from '../shared/useSlideshow'
import type { LetterboxParams } from './params'
import styles from './Letterbox.module.scss'

/** Time per typed letter (grapheme) of a subtitle. */
export const TYPE_MS = 45
/** The longest a subtitle types for: after it the rest shows at once (moving text stays under five seconds). */
export const TYPE_CAP_MS = 5000
const TYPE_CAP_STEPS = Math.floor(TYPE_CAP_MS / TYPE_MS)
const SIZES = '100vw'

const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null

/** `text` as user-perceived characters, so a joined emoji or an accented letter is typed whole. */
export function graphemes(text: string): string[] {
  return segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text)
}

/**
 * The typed part of `text`: grapheme by grapheme while `typing`, for TYPE_CAP_MS at most; the whole text at once when
 * not typing (reduced motion, paused, behind the lightbox). Starts over for a new text.
 */
function useTyped(text: string, typing: boolean): string {
  const parts = useMemo(() => graphemes(text), [text])
  const [typed, setTyped] = useState({ text, n: 0 })
  const n = typed.text === text ? typed.n : 0
  useEffect(() => {
    if (!typing || n >= parts.length) return
    const t = window.setTimeout(() => setTyped({ text, n: n + 1 >= TYPE_CAP_STEPS ? parts.length : n + 1 }), TYPE_MS)
    return () => window.clearTimeout(t)
  }, [typing, text, parts.length, n])
  return typing ? parts.slice(0, n).join('') : text
}

/**
 * Letterbox: one photo at a time as a film still, framed at `aspectRatio` between black bars tinted by the theme's
 * night tokens, its caption typed (or faded in) as a subtitle in the lower bar. With `autoplay` it moves on every
 * `intervalMs` with a pause button, holding while hovered, focused or behind the lightbox; reduced motion turns
 * autoplay and typing off. Left/Right step through, Enter or Space opens the still. The still on show is mounted, plus any
 * still fading out (each gone after its fade), and the next is warmed. Mobile fallback: none (the frame is squarer on a phone, so the
 * bars keep room for two lines of subtitle).
 */
export default function Letterbox({ world, params, paused = false, onFinished, onOpenPhoto }: SceneLayoutProps<LetterboxParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const { index, last, go, auto, userPaused, togglePause, holdProps, rootRef, live } = useSlideshow({ moments, autoplay: params.autoplay, intervalMs: params.intervalMs, reduced, paused, sizes: SIZES })
  const moment = moments[index]
  const subtitle = moment?.caption && params.captionPosition !== 'hidden' ? moment.caption : ''
  // nothing moves while paused or behind the lightbox: the subtitle is simply whole then
  const typing = params.captionStyle === 'typewriter' && !reduced && !userPaused && !paused
  const typed = useTyped(subtitle, typing)
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useEffect(() => {
    if (count > 0 && index === last) finish()
  }, [count, index, last, finish])

  if (!moment) {
    return (
      <div className={styles.empty}>
        <p>The reel is still being threaded.</p>
      </div>
    )
  }

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const target = stepIndex(e.key, index, count, HORIZONTAL)
    if (target === null) return
    e.preventDefault()
    go(target)
  }

  const label = photoLabel(moment, index, count)
  const fade = params.captionStyle === 'fade' && !reduced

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
      <div className={styles.screen}>
        <div className={styles.picture}>
          <AnimatePresence initial={false}>
            <m.button
              key={moment.id}
              type="button"
              className={styles.still}
              data-slide={index}
              aria-label={`Open ${label}`}
              onClick={() => onOpenPhoto(index)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0.3 : 1, ease: 'easeInOut' }}
            >
              <ProgressiveImage media={moment.media} alt={label} priority sizes={SIZES} className={styles.img} />
            </m.button>
          </AnimatePresence>
        </div>
        {subtitle && (
          <m.p
            key={`subtitle-${moment.id}`}
            className={styles.subtitle}
            aria-hidden="true"
            initial={fade ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.3 }}
          >
            {typed}
            {/* the rest, invisible, holds the subtitle's full size while it types: nothing reflows */}
            <span className={styles.untyped}>{subtitle.slice(typed.length)}</span>
          </m.p>
        )}
      </div>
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
