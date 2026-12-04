import { useRef, type FocusEvent, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { useRoving } from '../shared/hooks'
import { entrance, HORIZONTAL, layoutAttrs, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import type { FilmstripReelParams } from './params'
import styles from './FilmstripReel.module.scss'

const EAGER = 3

/** The number film prints beside frame `index`: 1, 1A, 2, 2A ... */
export function frameNumber(index: number): string {
  return `${Math.floor(index / 2) + 1}${index % 2 ? 'A' : ''}`
}

/**
 * Filmstrip reel: the photos as frames on one sideways reel of film, sprocket holes along both edges and the film's
 * frame numbers beside them, snapping frame by frame. Nothing moves by itself. Tab reaches the active frame,
 * Left/Right step (the reel follows the focus, the frame centred), Enter opens; a mouse winds it with the arrow
 * buttons, touch swipes it. It finishes when the end of the reel comes into view. Reduced motion: no smooth winding
 * and no entrance movement. Mobile fallback: none; a phone shows one frame at a time, the next peeking in.
 */
export default function FilmstripReel({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<FilmstripReelParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const reelRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLSpanElement>(null)
  const roving = useRoving(count)
  const { style, data } = layoutAttrs(params)
  const behavior: ScrollBehavior = reduced ? 'auto' : 'smooth'

  useFinishedWhenEmpty(count === 0, finish)
  useOnVisible(endRef, finish)

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>The reel is still empty.</p>
      </div>
    )
  }

  const onKeyDown = (e: KeyboardEvent<HTMLOListElement>) => {
    const target = stepIndex(e.key, roving.active, count, HORIZONTAL)
    if (target === null) return
    e.preventDefault()
    roving.focus(target)
  }

  const centre = (i: number) => (e: FocusEvent<HTMLButtonElement>) => {
    roving.setActive(i)
    e.currentTarget.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior })
  }

  // one frame either way; scroll snapping settles it on the frame
  const wind = (dir: 1 | -1) => {
    const reel = reelRef.current
    if (!reel) return
    const frame = reel.querySelector('li')?.getBoundingClientRect().width || reel.clientWidth * 0.8
    reel.scrollBy?.({ left: dir * frame, behavior })
  }

  const showCaptions = params.captionPosition !== 'hidden'

  return (
    <section className={styles.root} style={style} {...data} data-reduced={reduced || undefined} aria-label="Film reel">
      <div className={styles.viewport}>
        <button type="button" className={`${styles.wind} ${styles.windBack}`} tabIndex={-1} aria-label="Wind the reel back" onClick={() => wind(-1)}>
          ‹
        </button>
        <div ref={reelRef} className={styles.reel} data-reel="" data-sprockets={params.sprockets || undefined}>
          <ol className={styles.frames} aria-label="Frames" onKeyDown={onKeyDown}>
            {moments.map((moment, i) => {
              const label = photoLabel(moment, i, count)
              return (
                <m.li key={moment.id} className={styles.item} {...entrance(params.entranceAnimation, reduced, i)}>
                  <button
                    ref={roving.register(i)}
                    type="button"
                    className={styles.frame}
                    tabIndex={roving.tabIndex(i)}
                    onFocus={centre(i)}
                    onClick={() => onOpenPhoto(i)}
                    aria-label={`Open ${label}`}
                  >
                    <span className={styles.photo}>
                      <ProgressiveImage media={moment.media} alt={label} priority={i < EAGER} className={styles.img} sizes="(min-width: 820px) 26rem, 78vw" />
                    </span>
                  </button>
                  {(params.frameNumbers || (showCaptions && moment.caption)) && (
                    <span className={styles.edge} aria-hidden="true">
                      {params.frameNumbers && <span className={styles.number}>{frameNumber(i)}</span>}
                      {showCaptions && moment.caption && <span className={styles.caption}>{moment.caption}</span>}
                    </span>
                  )}
                </m.li>
              )
            })}
          </ol>
          <span ref={endRef} className={styles.end} aria-hidden="true" />
        </div>
        <button type="button" className={`${styles.wind} ${styles.windOn}`} tabIndex={-1} aria-label="Wind the reel on" onClick={() => wind(1)}>
          ›
        </button>
      </div>
    </section>
  )
}
