import type { AmbientProps } from './registry'
import { petals } from './draw'
import { useCanvasLoop } from './useCanvasLoop'
import styles from './Ambient.module.scss'

/** Anvi's sky: drifting clouds and a slow light leak (CSS), petals falling over them (canvas). */
export default function Petals({ tone }: AmbientProps) {
  const ref = useCanvasLoop(petals, tone, 30000, 14, 48)
  return (
    <>
      <span className={styles.clouds} aria-hidden="true" />
      <span className={styles.leak} aria-hidden="true" />
      <canvas ref={ref} className={styles.canvas} aria-hidden="true" />
    </>
  )
}
