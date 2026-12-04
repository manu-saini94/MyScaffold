import { useId } from 'react'
import styles from './Postcards.module.scss'

const W = 60
const H = 74
const STEP = 6
const R = 2.2
// Perforation: the stamp rect with the holes cut out (even-odd), used as a clip so no mask colours are needed.
// The side rows skip the holes at both ends: they would overlap the corner holes of the top and bottom rows.
const HOLES: [number, number][] = [
  ...Array.from({ length: W / STEP + 1 }, (_, i): [number, number] => [i * STEP, 0]),
  ...Array.from({ length: W / STEP + 1 }, (_, i): [number, number] => [i * STEP, H]),
  ...Array.from({ length: Math.floor(H / STEP) - 1 }, (_, i): [number, number] => [0, (i + 1) * STEP + 1]),
  ...Array.from({ length: Math.floor(H / STEP) - 1 }, (_, i): [number, number] => [W, (i + 1) * STEP + 1]),
]
const PERFORATED = `M0 0H${W}V${H}H0Z${HOLES.map(([cx, cy]) => `M${cx - R} ${cy}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0`).join('')}`

/**
 * A perforated stamp in the world's accent colour. It carries no lettering: at stamp size the script could never reach
 * the legible 18px floor, so the heart says it alone.
 */
export function Stamp() {
  const clip = useId()
  return (
    <svg className={styles.stamp} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <path d={PERFORATED} clipRule="evenodd" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect width={W} height={H} className={styles.stampPaper} />
        <rect x="5" y="5" width={W - 10} height={H - 10} className={styles.stampInk} />
        <rect x="8" y="8" width={W - 16} height={H - 16} className={styles.stampFrame} />
        <path
          d="M30 50c-9-6.5-14-11-14-17.2 0-4.1 3.1-7 6.7-7 3 0 5.6 1.8 7.3 4.4 1.7-2.6 4.3-4.4 7.3-4.4 3.6 0 6.7 2.9 6.7 7C44 39 39 43.5 30 50z"
          className={styles.stampHeart}
        />
      </g>
    </svg>
  )
}

/**
 * A round postmark with wavy cancellation lines and a heart in the middle. It carries no lettering: the place and date
 * would need about 24 user units to reach the 18px floor on a 28-unit rim, so they show on the card itself instead
 * (the address line and the back).
 */
export function Postmark() {
  return (
    <svg className={styles.postmark} viewBox="0 0 168 84" aria-hidden="true">
      <g className={styles.postmarkInk}>
        <circle cx="42" cy="42" r="35" fill="none" strokeWidth="1.6" />
        <circle cx="42" cy="42" r="23" fill="none" strokeWidth="0.9" />
        <path className={styles.postmarkHeart} d="M42 52c-6-4.3-9.3-7.3-9.3-11.5 0-2.7 2-4.7 4.4-4.7 2 0 3.8 1.2 4.9 2.9 1.1-1.7 2.9-2.9 4.9-2.9 2.4 0 4.4 2 4.4 4.7 0 4.2-3.3 7.2-9.3 11.5z" />
        {[24, 34, 44, 54, 64].map((y) => (
          <path key={y} d={`M80 ${y}q8-6 16 0t16 0t16 0t16 0t16 0`} fill="none" strokeWidth="1.3" />
        ))}
      </g>
    </svg>
  )
}
