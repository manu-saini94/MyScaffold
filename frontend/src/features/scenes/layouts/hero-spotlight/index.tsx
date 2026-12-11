import { useRef, useState, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { aspectOf, uncroppedAttrs } from '../shared/fit'
import { useRoving } from '../shared/hooks'
import { entrance, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import { ShapedPhoto } from '../shared/ShapedPhoto'
import type { HeroSpotlightParams } from './params'
import styles from './HeroSpotlight.module.scss'

const EAGER = 8

/**
 * Hero spotlight: one large photo (the first favourite to begin with) over a wrapping row of small ones. Choosing a
 * small one puts it in the spotlight; pressing the spotlight opens it. Tab reaches the spotlight and then the chosen
 * thumbnail, the arrows step through. Mobile fallback: none (it only gets smaller).
 */
export default function HeroSpotlight({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<HeroSpotlightParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const endRef = useRef<HTMLDivElement>(null)
  const roving = useRoving(count)
  const [chosen, setChosen] = useState(() => Math.max(0, moments.findIndex((moment) => moment.favourite)))
  const { style, data } = uncroppedAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useOnVisible(endRef, finish)

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>The spotlight is waiting for its first photo.</p>
      </div>
    )
  }

  const index = Math.min(chosen, count - 1)
  const hero = moments[index]!
  const heroLabel = photoLabel(hero, index, count)

  const show = (i: number) => {
    setChosen(i)
    roving.setActive(i)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const target = stepIndex(e.key, index, count)
    if (target === null) return
    e.preventDefault()
    show(target)
    roving.focus(target)
  }

  return (
    <div className={styles.root} style={style} {...data} data-reduced={reduced || undefined}>
      <m.figure key={hero.id} className={styles.stage} data-spotlight {...entrance(params.entranceAnimation, reduced)}>
        <button type="button" className={styles.hero} onClick={() => onOpenPhoto(index)} aria-label={`Open ${heroLabel}`}>
          {/* 70vh caps a tall photo, so the thumbnails stay in reach */}
          <ShapedPhoto media={hero.media} alt={heroLabel} priority width={`min(100%, calc(70vh * ${aspectOf(hero.media)}))`} sizes="(min-width: 900px) 56rem, 100vw" />
        </button>
        {hero.caption && params.captionPosition !== 'hidden' && (
          <figcaption className={styles.caption} aria-hidden="true">
            {hero.caption}
          </figcaption>
        )}
      </m.figure>
      {count > 1 && (
        <ul className={styles.thumbs} aria-label="Photos" onKeyDown={onKeyDown}>
          {moments.map((moment, i) => {
            const label = photoLabel(moment, i, count)
            const aspect = aspectOf(moment.media)
            return (
              <li key={moment.id} className={styles.thumb}>
                <button
                  ref={roving.register(i)}
                  type="button"
                  className={styles.card}
                  // the one Tab stop of the strip is the photo on show
                  tabIndex={i === index ? 0 : -1}
                  aria-current={i === index || undefined}
                  onClick={() => show(i)}
                  aria-label={`Show ${label}`}
                >
                  <ShapedPhoto media={moment.media} alt={label} priority={i < EAGER} width={`${Math.min(1, aspect) * 100}%`} sizes="6rem" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}
