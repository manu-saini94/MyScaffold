import { useEffect, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { seeded } from '../../../../worlds/MemoryWall/wallMath'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { chunk } from '../shared/groups'
import { useRoving } from '../shared/hooks'
import { entrance, HORIZONTAL, layoutAttrs, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import { usePhoneWidth } from '../useNarrowViewport'
import type { ClotheslineParams } from './params'
import styles from './Clothesline.module.scss'

const EAGER = 4
/** How far a string sags at its middle, in px; the string is drawn this deep plus its own thickness. */
const SAG = 26
const STRING_TOP = 4

const round = (n: number) => Math.round(n * 10) / 10 || 0

/** How far below the string's ends photo `k` of `n` hangs, in px: the string's sag at its place (a parabola). */
export function hangDrop(k: number, n: number, sag: number): number {
  const t = (k + 0.5) / n
  return 4 * sag * t * (1 - t)
}

export interface HangLook {
  /** Degrees each way the photo sways, within ±swing and never less than half of it. */
  swing: number
  /** Seconds for one sway, 4 to 7, so neighbours never move in step. */
  seconds: number
}

/** How a photo sways on its peg: the same id always sways the same way. */
export function hangLook(id: string, swing: number): HangLook {
  const side = seeded(id, 2) < 0.5 ? -1 : 1
  return { swing: round(side * (0.5 + 0.5 * seeded(id, 3)) * swing), seconds: round(4 + 3 * seeded(id, 6)) }
}

/** Photos on one string: perLine, two on a phone. */
export function lineSize(perLine: number, narrow: boolean): number {
  return narrow ? Math.min(2, perLine) : perLine
}

/**
 * Where Up (-1) or Down (1) goes from photo `active` on strings of `size`: the same place on the string above or below,
 * or the nearest photo of a shorter one; null on the first string going up or the last going down.
 */
export function lineStep(active: number, size: number, count: number, dir: 1 | -1): number | null {
  const line = Math.floor(active / size) + dir
  const lines = Math.ceil(count / size)
  if (line < 0 || line >= lines) return null
  return Math.min(count - 1, line * size + (active % size))
}

/** Which strings are on screen (or near it), so the ones off screen can hold still. All of them without an observer. */
function useStringsOnScreen(container: { current: HTMLElement | null }, strings: string): (line: number) => boolean {
  const [onScreen, setOnScreen] = useState<ReadonlySet<number>>(() => new Set())
  const observable = typeof IntersectionObserver !== 'undefined'
  useEffect(() => {
    const el = container.current
    if (!el || !observable) return
    const lines = [...el.querySelectorAll<HTMLElement>('[data-line]')]
    const io = new IntersectionObserver(
      (entries) =>
        setOnScreen((prev) => {
          const next = new Set(prev)
          for (const e of entries) {
            const i = Number((e.target as HTMLElement).dataset.line)
            if (e.isIntersecting) next.add(i)
            else next.delete(i)
          }
          return next
        }),
      { rootMargin: '200px 0px' },
    )
    lines.forEach((s) => io.observe(s))
    return () => io.disconnect()
    // `strings` names the strings (their first photos): new strings are new elements, observed afresh
  }, [container, strings, observable])
  return (line) => !observable || onScreen.has(line)
}

/**
 * Clothesline: the photos pegged on strings across the page, perLine to a string, each hanging where the string sags
 * and swaying gently on its peg (CSS rotation only, each at its own pace). It holds while hovered or focused, while a
 * photo is open, and with its pause button. Tab reaches the active photo; Left/Right step in story order, Up/Down move
 * to the string above or below; Enter opens. Reduced motion, or swing 0: the photos hang still and there is nothing to
 * pause. Strings off screen hold still. Mobile fallback: none; a phone-wide screen hangs two photos to a string.
 */
export default function Clothesline({ world, params, paused = false, onFinished, onOpenPhoto }: SceneLayoutProps<ClotheslineParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const narrow = usePhoneWidth()
  const finish = useFinishOnce(onFinished)
  const endRef = useRef<HTMLDivElement>(null)
  const linesRef = useRef<HTMLDivElement>(null)
  const size = lineSize(params.perLine, narrow)
  const lines = useMemo(() => chunk(count, size).map((g) => g.indices), [count, size])
  const onScreen = useStringsOnScreen(linesRef, lines.map((l) => moments[l[0]!]!.id).join('|'))
  const roving = useRoving(count)
  const [userPaused, setUserPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const moving = !reduced && params.swing > 0
  const playing = moving && !userPaused && !held && !paused
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useOnVisible(endRef, finish)

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>Nothing on the line yet.</p>
      </div>
    )
  }

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    let target = stepIndex(e.key, roving.active, count, HORIZONTAL)
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      target = lineStep(roving.active, size, count, e.key === 'ArrowUp' ? -1 : 1)
    }
    if (target === null) return
    e.preventDefault()
    roving.focus(target)
  }

  const holdOff = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false)
  }

  const depth = SAG + STRING_TOP * 2

  return (
    <section className={styles.root} style={style} {...data} data-reduced={reduced || undefined} aria-label="Photos on the line">
      {moving && (
        <div className={styles.controls}>
          <button type="button" className={styles.control} onClick={() => setUserPaused((v) => !v)} aria-pressed={userPaused} aria-label="Pause the swaying">
            {userPaused ? '▶' : '❚❚'}
          </button>
        </div>
      )}
      <div
        ref={linesRef}
        className={styles.lines}
        data-playing={playing}
        data-moving={moving || undefined}
        onKeyDown={onKeyDown}
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={holdOff}
      >
        {lines.map((indices, l) => (
          <div key={moments[indices[0]!]!.id} className={styles.line} data-line={l} data-on-screen={onScreen(l) || undefined}>
            <svg className={styles.string} viewBox={`0 0 100 ${depth}`} preserveAspectRatio="none" style={{ height: depth }} aria-hidden="true" focusable="false">
              <path d={`M0 ${STRING_TOP} Q50 ${STRING_TOP + 2 * SAG} 100 ${STRING_TOP}`} vectorEffect="non-scaling-stroke" />
            </svg>
            <ul className={styles.photos} aria-label={`Line ${l + 1} of ${lines.length}`} style={{ gridTemplateColumns: `repeat(${indices.length}, minmax(0, 1fr))` }}>
              {indices.map((i, k) => {
                const moment = moments[i]!
                const label = photoLabel(moment, i, count)
                const look = hangLook(moment.id, params.swing)
                const vars = {
                  '--drop': `${round(STRING_TOP + hangDrop(k, indices.length, SAG))}px`,
                  '--swing': `${look.swing}deg`,
                  '--sway-s': `${look.seconds}s`,
                } as CSSProperties
                return (
                  <m.li key={moment.id} className={styles.hang} style={vars} {...entrance(params.entranceAnimation, reduced, i)}>
                    <div className={styles.sway}>
                      <span className={styles.peg} aria-hidden="true" />
                      <button
                        ref={roving.register(i)}
                        type="button"
                        className={styles.card}
                        tabIndex={roving.tabIndex(i)}
                        onFocus={() => roving.setActive(i)}
                        onClick={() => onOpenPhoto(i)}
                        aria-label={`Open ${label}`}
                      >
                        <ProgressiveImage media={moment.media} alt={label} priority={i < EAGER} sizes="(min-width: 820px) 15rem, 45vw" />
                        {params.captionPosition !== 'hidden' && moment.caption && (
                          <span className={styles.caption} aria-hidden="true">
                            {moment.caption}
                          </span>
                        )}
                      </button>
                    </div>
                  </m.li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </section>
  )
}
