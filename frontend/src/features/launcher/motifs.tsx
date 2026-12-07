import type { ReactNode } from 'react'
import type { Motif } from './ringTheme'
import styles from './OrbRing.module.scss'

const shape = (d: string) => <path className={styles.shape} d={d} />
const line = (d: string) => <path className={styles.line} d={d} />
const bead = (r: number, cx = 0, cy = 0) => <circle className={styles.shape} cx={cx} cy={cy} r={r} />

/** Each motif is drawn around 0,0 and stays within a radius of 5 (drawn MOTIF_SCALE times larger). */
export const MOTIF_SHAPES: Record<Motif, ReactNode> = {
  petal: shape('M0-4.8C3.6-3 4 1.8 0 4.8-4 1.8-3.6-3 0-4.8Z'),
  blossom: (
    <>
      {[0, 72, 144, 216, 288].map((turn) => (
        <circle key={turn} className={styles.shape} cy={-2.6} r={2} transform={`rotate(${turn})`} />
      ))}
      <circle className={styles.core} r={1.3} />
    </>
  ),
  heart: shape('M0 4.2C-6.2.4-4.6-5.4 0-2.2 4.6-5.4 6.2.4 0 4.2Z'),
  sparkle: shape('M0-5C.8-1.6 1.6-.8 5 0 1.6.8.8 1.6 0 5-.8 1.6-1.6.8-5 0-1.6-.8-.8-1.6 0-5Z'),
  snow: line('M0-4.8V4.8M-4.2-2.4 4.2 2.4M-4.2 2.4 4.2-2.4'),
  leaf: (
    <>
      {shape('M0-5C4.4-2.6 4 2.2 0 4C-4 2.2-4.4-2.6 0-5Z')}
      {line('M0-2.4V5')}
    </>
  ),
  lantern: (
    <>
      {shape('M-2.4-3H2.4C4.2-1.2 4.2 1.4 2.4 3H-2.4C-4.2 1.4-4.2-1.2-2.4-3Z')}
      {line('M0-5V-3M0 3V5')}
    </>
  ),
  firefly: (
    <>
      <circle className={styles.halo} r={4.8} />
      {bead(2.1)}
    </>
  ),
  rain: shape('M0-4.8C1.4-2.4 3.2-.4 3.2 1.6A3.2 3.2 0 0 1-3.2 1.6C-3.2-.4-1.4-2.4 0-4.8Z'),
  ember: shape('M.6-5C.4-2 3.4-1.4 3.2 1.6 3 3.6 1.6 4.8 0 4.8S-3.2 3.4-3 1.2C-2.8-.6-1.4-1-1.2-2.4-.2-1.8.2-3.4.6-5Z'),
  bubble: (
    <>
      <circle className={styles.halo} r={4.4} />
      <circle className={styles.line} r={4.2} />
    </>
  ),
  wave: line('M-4.6-1.6Q-2.3-4.4 0-1.6T4.6-1.6M-4.6 2.2Q-2.3-.6 0 2.2T4.6 2.2'),
  cloud: shape('M-3 2.8A2 2 0 0 1-2.8-1.1 3 3 0 0 1 2.7-1.4 2.2 2.2 0 0 1 3 2.8Z'),
  planet: (
    <>
      {bead(2.6)}
      <ellipse className={styles.line} rx={4.8} ry={1.7} transform="rotate(-24)" />
    </>
  ),
  aurora: line('M-3.4 3.6Q-5-.4-2.6-3.8M0 4.4Q-1.8 0 .8-4.6M3.4 3.6Q1.8-.2 4-3'),
  rune: (
    <>
      {line('M0-4.8 3.6 0 0 4.8-3.6 0Z')}
      {bead(1.2)}
    </>
  ),
  moon: shape('M1.6-4.6A4.8 4.8 0 1 0 4.6 1.6 3.8 3.8 0 0 1 1.6-4.6Z'),
  dot: bead(2.6),
}
