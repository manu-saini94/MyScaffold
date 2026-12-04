import type { CSSProperties } from 'react'
import { seconds, useCssLayer } from './cssLayer'
import type { SceneAmbientProps } from './types'
import styles from './Ambient.module.scss'

/** Four small rune strokes (12 o'clock, around the 200,200 centre); each tick uses one, rotated into place. */
const GLYPHS = ['M200 18v16M194 22l12 8', 'M196 18v16M196 18l8 6l-8 6', 'M194 18l12 16M206 18l-12 16', 'M200 18v16M194 26h12']

function ring(radius: number, ticks: number, offset: number) {
  return Array.from({ length: ticks }, (_, i) => (
    <path key={i} d={GLYPHS[(i + offset) % GLYPHS.length]!} transform={`rotate(${(360 / ticks) * i} 200 200) translate(0 ${182 - radius})`} />
  ))
}

/** A glowing rune ring: two SVG rings of rune strokes turning in opposite directions over a pulsing glow. */
export default function RuneRing({ speed, motion }: SceneAmbientProps) {
  const { ref, flags, rate } = useCssLayer<HTMLDivElement>(speed, motion)
  return (
    <div ref={ref} className={`${styles.layer} ${styles.runes}`} {...flags} aria-hidden="true">
      <span className={styles.runeGlow} style={{ '--dur': seconds(6, rate) } as CSSProperties} />
      <svg className={styles.runeRing} viewBox="0 0 400 400" style={{ '--dur': seconds(90, rate) } as CSSProperties}>
        <circle cx="200" cy="200" r="190" />
        <circle cx="200" cy="200" r="160" />
        {ring(182, 24, 0)}
      </svg>
      <svg className={`${styles.runeRing} ${styles.runeInner}`} viewBox="0 0 400 400" style={{ '--dur': seconds(60, rate) } as CSSProperties}>
        <circle cx="200" cy="200" r="120" />
        {ring(132, 16, 2)}
      </svg>
    </div>
  )
}
