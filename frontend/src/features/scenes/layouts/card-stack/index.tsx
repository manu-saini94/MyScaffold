import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { AnimatePresence, m, type Variants } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import type { Moment } from '../../../../types/api'
import type { SceneLayoutProps } from '../registry'
import { HORIZONTAL, layoutAttrs, photoLabel, stepIndex, endSwipe, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import type { CardStackParams } from './params'
import styles from './CardStack.module.scss'

const EASE = [0.16, 1, 0.3, 1] as const

/** The leaving card flies off the side it was sent to (`custom` is the direction); reduced motion only fades. */
const FLING: Variants = {
  exit: (direction: 1 | -1) => ({ x: `${-direction * 120}%`, rotate: -direction * 12, opacity: 0, transition: { duration: 0.45, ease: EASE } }),
}
const FADE: Variants = { exit: { opacity: 0, transition: { duration: 0.2 } } }

/** Indices of the cards in the deck, top first: the current one and up to `visible - 1` under it. */
export function deckOf(index: number, count: number, visible: number): number[] {
  return Array.from({ length: Math.max(0, Math.min(visible, count - index)) }, (_, k) => index + k)
}

/**
 * Card stack: a deck of photo cards, the top one on show. Drag it aside (left for the next card, right for the one
 * before), or use the buttons or the Left/Right keys; Enter or Space on the top card opens it. Only the deck's
 * `visible` cards are mounted. Reduced motion: no fling or tilt, the cards change in a short fade. Mobile fallback:
 * none (it is made for touch).
 */
export default function CardStack({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<CardStackParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState<1 | -1>(1)
  const deckRef = useRef<HTMLDivElement>(null)
  /** Set when the keyboard was on the old top card: the new one takes the focus, so it is not lost. */
  const refocus = useRef(false)
  const last = count - 1
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useEffect(() => {
    if (count > 0 && index === last) finish()
  }, [count, index, last, finish])
  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    // by index: the card that left may still be in the DOM, fading out
    deckRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.focus()
  }, [index])

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>The deck is still being shuffled.</p>
      </div>
    )
  }

  const go = (target: number) => {
    const i = Math.min(last, Math.max(0, target))
    if (i === index) return
    refocus.current = !!deckRef.current?.contains(document.activeElement)
    setDirection(i > index ? 1 : -1)
    setIndex(i)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = stepIndex(e.key, index, count, HORIZONTAL)
    if (target === null) return
    e.preventDefault()
    go(target)
  }

  const deck = deckOf(index, count, params.visible)

  return (
    <section
      className={styles.root}
      style={style}
      {...data}
      data-reduced={reduced || undefined}
      aria-roledescription="card deck"
      aria-label="Photos"
      onKeyDown={onKeyDown}
    >
      <div ref={deckRef} className={styles.deck}>
        <AnimatePresence initial={false} custom={direction}>
          {deck
            .map((i, depth) => (
              <Card
                key={moments[i]!.id}
                moment={moments[i]!}
                index={i}
                count={count}
                depth={depth}
                reduced={reduced}
                swipe={params.swipe}
                overlayCaption={params.captionPosition === 'overlay'}
                onOpen={onOpenPhoto}
                onSwipe={(step) => go(index + step)}
              />
            ))
            .reverse()}
        </AnimatePresence>
      </div>
      {params.captionPosition === 'below' || params.captionPosition === 'side' ? (
        <p className={styles.caption} aria-hidden="true">
          {moments[index]!.caption}
        </p>
      ) : null}
      <div className={styles.controls}>
        <button type="button" className={styles.control} onClick={() => go(index - 1)} aria-disabled={index === 0 || undefined} aria-label="Previous card">
          ‹
        </button>
        <span className={styles.count} aria-live="polite">
          {index + 1} of {count}
        </span>
        <button type="button" className={styles.control} onClick={() => go(index + 1)} aria-disabled={index === last || undefined} aria-label="Next card">
          ›
        </button>
      </div>
    </section>
  )
}

interface CardProps {
  moment: Moment
  index: number
  count: number
  /** 0 is the top card. */
  depth: number
  reduced: boolean
  swipe: boolean
  overlayCaption: boolean
  onOpen: (index: number) => void
  onSwipe: (step: 1 | -1) => void
}

function Card({ moment, index, count, depth, reduced, swipe, overlayCaption, onOpen, onSwipe }: CardProps) {
  const top = depth === 0
  const dragged = useRef(false)
  const label = photoLabel(moment, index, count)
  const rest = reduced ? { opacity: 1, y: 0, scale: 1 } : { opacity: 1, y: depth * 14, scale: 1 - depth * 0.05, rotate: depth === 0 ? 0 : depth % 2 ? 2 : -2 }

  return (
    <m.button
      type="button"
      className={styles.card}
      style={{ zIndex: 10 - depth } as CSSProperties}
      data-top={top || undefined}
      data-index={index}
      tabIndex={top ? 0 : -1}
      aria-hidden={top ? undefined : true}
      aria-label={`Open ${label}`}
      variants={reduced ? FADE : FLING}
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 30 }}
      animate={rest}
      exit="exit"
      transition={{ duration: reduced ? 0.2 : 0.45, ease: EASE }}
      drag={top && swipe ? 'x' : false}
      dragSnapToOrigin
      dragElastic={0.6}
      onDragStart={() => {
        dragged.current = true
      }}
      onDragEnd={(_, info) => endSwipe(info, dragged, onSwipe)}
      onClick={() => {
        // a drag that ends over the card is not a press
        if (dragged.current) {
          dragged.current = false
          return
        }
        if (top) onOpen(index)
      }}
    >
      <span className={styles.photo}>
        <ProgressiveImage media={moment.media} alt={label} priority={depth < 2} className={styles.img} sizes="(min-width: 560px) 26rem, 86vw" />
      </span>
      {moment.caption && top && overlayCaption && (
        <span className={styles.caption} aria-hidden="true">
          {moment.caption}
        </span>
      )}
    </m.button>
  )
}
