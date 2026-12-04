import type { CSSProperties } from 'react'
import { seconds, useCssLayer } from './cssLayer'
import type { SceneAmbientProps } from './types'
import styles from './Ambient.module.scss'

/** Aurora ribbons: soft pre-blurred curtains swaying on transform only (CSS; no canvas, no live blur). */
export default function Aurora({ density, speed, motion }: SceneAmbientProps) {
  const { ref, flags, rate, count } = useCssLayer<HTMLDivElement>(speed, motion)
  const n = count(3, 5, density)
  return (
    <div ref={ref} className={`${styles.layer} ${styles.aurora}`} {...flags} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={styles.ribbon} style={{ '--i': i, '--dur': seconds(14 + i * 5, rate) } as CSSProperties} />
      ))}
    </div>
  )
}
