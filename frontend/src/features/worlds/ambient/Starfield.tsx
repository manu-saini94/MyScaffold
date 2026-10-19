import type { AmbientProps } from './registry'
import { stars } from './draw'
import { useCanvasLoop } from './useCanvasLoop'
import styles from './Ambient.module.scss'

/** Manu's sky: twinkling stars, faint constellation lines and a mountain ridge along the bottom. */
export default function Starfield({ tone }: AmbientProps) {
  const ref = useCanvasLoop(stars, tone, 9000, 40, 220)
  return (
    <>
      <canvas ref={ref} className={styles.canvas} aria-hidden="true" />
      <svg className={styles.ridge} viewBox="0 0 1440 220" preserveAspectRatio="none" aria-hidden="true">
        <path className={styles.ridgeBack} d="M0 220V150l120-60 110 50 150-95 140 85 120-40 160 70 150-110 170 90 130-45 190 85v40z" />
        <path className={styles.ridgeFront} d="M0 220v-40l160-50 130 45 170-75 150 70 190-55 160 60 180-70 300 85v30z" />
      </svg>
    </>
  )
}
