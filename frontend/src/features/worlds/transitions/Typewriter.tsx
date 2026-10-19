import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import { CHAR_MS, TYPE_DELAY_MS, captionChars } from '../../story/timing'
import styles from './Typewriter.module.scss'

/** Characters showing `elapsed` ms in. Reduced motion (or no text) shows everything at once. */
export function typedAt(length: number, elapsed: number, delay: number, charMs: number, reduced: boolean): number {
  if (reduced || length === 0) return length
  if (elapsed < delay) return 0
  return Math.min(length, Math.floor((elapsed - delay) / charMs) + 1)
}

interface TypewriterProps {
  text: string
  /** Start typing; until then nothing shows (the space is reserved). Default true. */
  running?: boolean
  delay?: number
  charMs?: number
  className?: string
  as?: 'p' | 'div'
}

/**
 * Captions and letters type themselves out (story mode's caption rule: by code point, the untyped rest keeps its
 * space so nothing reflows). Screen readers get the whole text at once; reduced motion shows it whole. Key it by the
 * text when the text can change in place, so typing starts over.
 */
export function Typewriter({ text, running = true, delay = TYPE_DELAY_MS, charMs = CHAR_MS, className, as: Tag = 'p' }: TypewriterProps) {
  const reduced = useReducedMotion()
  const chars = captionChars(text)
  const [elapsed, setElapsed] = useState(0)
  const elapsedRef = useRef(0)
  const n = running ? typedAt(chars.length, elapsed, delay, charMs, reduced) : 0
  const done = n >= chars.length

  useEffect(() => {
    if (!running || reduced || done) return
    // a paused run resumes where it stopped
    const start = performance.now() - elapsedRef.current
    let raf = requestAnimationFrame(function tick(now) {
      elapsedRef.current = now - start
      setElapsed(elapsedRef.current)
      raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  }, [running, reduced, done])

  return (
    <Tag className={[styles.typewriter, className].filter(Boolean).join(' ')} data-typed={n}>
      <span className={styles.srOnly}>{chars.join('')}</span>
      <span aria-hidden="true">{chars.slice(0, n).join('')}</span>
      {!done && running && <span aria-hidden="true" className={styles.caret} />}
      <span aria-hidden="true" className={styles.untyped}>
        {chars.slice(n).join('')}
      </span>
    </Tag>
  )
}
