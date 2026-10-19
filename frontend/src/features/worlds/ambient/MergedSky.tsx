import type { AmbientProps } from './registry'
import { merged } from './draw'
import { useCanvasLoop } from './useCanvasLoop'
import styles from './Ambient.module.scss'

/** Our World: his stars and her petals in one sky, over both their clouds. */
export default function MergedSky({ tone }: AmbientProps) {
  const ref = useCanvasLoop(merged, tone, 14000, 30, 150)
  return (
    <>
      <span className={styles.clouds} aria-hidden="true" />
      <canvas ref={ref} className={styles.canvas} aria-hidden="true" />
    </>
  )
}
