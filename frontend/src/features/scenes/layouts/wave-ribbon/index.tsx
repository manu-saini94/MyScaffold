import { useRef, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { aspectOf, uncroppedAttrs } from '../shared/fit'
import { useElementWidth, useRoving } from '../shared/hooks'
import { entrance, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import { ShapedPhoto } from '../shared/ShapedPhoto'
import type { WaveRibbonParams } from './params'
import styles from './WaveRibbon.module.scss'

const EAGER = 3
/** Photos from one crest of the wave to the next. */
const PERIOD = 6

/** Where photo `i` sits across the page: 0 at the start edge, 1 at the end edge. */
export function waveAt(i: number): number {
  return (1 - Math.cos((2 * Math.PI * i) / PERIOD)) / 2
}

/** The share of the width a photo takes, in %: wider on a small screen, where the wave is gentler. */
const photoShare = (width: number) => (width < 560 ? 78 : width < 900 ? 58 : 42)

/**
 * Wave ribbon: the photos one under another, swinging from side to side, with a ribbon running through them. Every
 * offset is a percentage of what is left beside the photo, so nothing can overflow. Tab reaches the active photo, the
 * arrows step through in order. Mobile fallback: none (it is one column).
 */
export default function WaveRibbon({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<WaveRibbonParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const rootRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const share = photoShare(useElementWidth(rootRef))
  const roving = useRoving(count)
  const { style, data } = uncroppedAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useOnVisible(endRef, finish)

  const onKeyDown = (e: KeyboardEvent<HTMLOListElement>) => {
    const target = stepIndex(e.key, roving.active, count)
    if (target === null) return
    e.preventDefault()
    roving.focus(target)
  }

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>The ribbon is waiting for its first photo.</p>
      </div>
    )
  }

  // a lone photo sits in the middle, not at the wave's start
  const placeOf = (i: number) => (count === 1 ? 0.5 : waveAt(i))
  const middle = (i: number) => placeOf(i) * (100 - share) + share / 2

  return (
    <div ref={rootRef} className={styles.root} style={style} {...data} data-reduced={reduced || undefined}>
      <ol className={styles.list} aria-label="Photos" onKeyDown={onKeyDown}>
        {moments.map((moment, i) => {
          const label = photoLabel(moment, i, count)
          return (
            <li key={moment.id} className={styles.item}>
              <m.div className={styles.stop} style={{ width: `${share}%`, marginInlineStart: `${placeOf(i) * (100 - share)}%` }} {...entrance(params.entranceAnimation, reduced)}>
                <button
                  ref={roving.register(i)}
                  type="button"
                  className={styles.card}
                  tabIndex={roving.tabIndex(i)}
                  onFocus={() => roving.setActive(i)}
                  onClick={() => onOpenPhoto(i)}
                  aria-label={`Open ${label}`}
                >
                  <ShapedPhoto media={moment.media} alt={label} priority={i < EAGER} width={`min(100%, calc(30rem * ${aspectOf(moment.media)}))`} sizes="(min-width: 900px) 30rem, 80vw" />
                </button>
                {moment.caption && params.captionPosition !== 'hidden' && (
                  <p className={styles.caption} aria-hidden="true">
                    {moment.caption}
                  </p>
                )}
              </m.div>
              {params.ribbon && i < count - 1 && (
                <svg className={styles.ribbon} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <path d={`M${middle(i)} 0C${middle(i)} 60 ${middle(i + 1)} 40 ${middle(i + 1)} 100`} />
                </svg>
              )}
            </li>
          )
        })}
      </ol>
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}
