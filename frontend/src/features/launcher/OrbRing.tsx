import { useId } from 'react'
import { MOTIF_SHAPES } from './motifs'
import { MOTIF_SCALE, ringGeometry, type Motif } from './ringTheme'
import styles from './OrbRing.module.scss'

/** Rim dash pattern per motif, in px (dash, gap, ...). Absent: an unbroken rim. */
const RIM_DASHES: Partial<Record<Motif, readonly number[]>> = {
  petal: [20, 4],
  blossom: [11, 4, 1, 4],
  sparkle: [14, 5, 1, 5],
  snow: [0.1, 5],
  leaf: [9, 5],
  lantern: [3, 4],
  firefly: [0.1, 8],
  rain: [2, 4.5],
  ember: [7, 3, 2, 3],
  bubble: [0.1, 6.5],
  wave: [15, 6],
  cloud: [24, 7],
  planet: [32, 5, 4, 5],
  aurora: [6, 2],
  rune: [5, 3, 1, 3],
}

/** Where the three motifs sit on the ring (degrees from the top) and how large each is. */
const SEATS = [
  { turn: 38, scale: 1 },
  { turn: 162, scale: 0.9 },
  { turn: 276, scale: 0.75 },
] as const

interface OrbRingProps {
  /** Disc diameter in px. */
  size: number
  motif: Motif
  companion: Motif | null
  /** 0..1 of the world seen; 0 draws no arc. */
  progress: number
  /** A locked world: the same theme, dimmed and still. */
  muted: boolean
}

/** The themed ring of one orb: a rim (with the progress arc on it) and a few motifs drifting round. */
export function OrbRing({ size, motif, companion, progress, muted }: OrbRingProps) {
  const gid = useId()
  const g = ringGeometry(size)
  const dashes = RIM_DASHES[motif]
  const length = dashes?.reduce((sum, n) => sum + n, 0) ?? 0
  const circle = { cx: g.centre, cy: g.centre, r: g.ringRadius }
  const frame = { viewBox: `0 0 ${g.box} ${g.box}`, 'aria-hidden': true, 'data-muted': muted || undefined }
  const paint = `url(#${gid})`
  return (
    <>
      <svg className={styles.ring} {...frame}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop className={styles.stopA} offset="0" />
            <stop className={styles.stopB} offset="0.55" />
            <stop className={styles.stopA} offset="1" />
          </linearGradient>
        </defs>
        <circle
          className={styles.rim}
          {...circle}
          stroke={paint}
          pathLength={dashes ? g.repeats(length) * length : undefined}
          strokeDasharray={dashes?.join(' ')}
          data-under={progress > 0 || undefined}
        />
        {progress > 0 && (
          <circle
            className={styles.arc}
            {...circle}
            stroke={paint}
            strokeWidth={g.arcWidth}
            pathLength={1}
            strokeDasharray={`${progress} 1`}
            transform={`rotate(-90 ${g.centre} ${g.centre})`}
            data-progress
          />
        )}
      </svg>
      <svg className={styles.orbit} {...frame}>
        {SEATS.map((seat, i) => {
          const name = i === 1 && companion ? companion : motif
          return (
            <g key={seat.turn} data-motif={name} transform={`rotate(${seat.turn} ${g.centre} ${g.centre})`}>
              <g transform={`translate(${g.centre} ${g.centre - g.motifRadius}) scale(${seat.scale * MOTIF_SCALE})`}>{MOTIF_SHAPES[name]}</g>
            </g>
          )
        })}
      </svg>
    </>
  )
}
