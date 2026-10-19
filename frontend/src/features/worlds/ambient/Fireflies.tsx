import type { AmbientProps } from './registry'
import { fireflies } from './draw'
import { useCanvasLoop } from './useCanvasLoop'
import styles from './Ambient.module.scss'

/** Warm evening: fireflies wandering low and pulsing. */
export default function Fireflies({ tone }: AmbientProps) {
  const ref = useCanvasLoop(fireflies, tone, 30000, 12, 40)
  return <canvas ref={ref} className={styles.canvas} aria-hidden="true" />
}
