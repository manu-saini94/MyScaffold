import type { CSSProperties } from 'react'
import { seconds, useCssLayer } from './cssLayer'
import { flagParam, type SceneAmbientProps } from './types'
import styles from './Ambient.module.scss'

/** One wave period is 720 units; the path spans two screens of 1440 so a -50% translate loops without a seam. */
const WAVE = `M0 60 Q180 22 360 60 ${Array.from({ length: 7 }, (_, i) => `T${720 + i * 360} 60`).join(' ')} V140 H0Z`

/**
 * Gentle wave parallax: a few SVG swells sliding sideways at different paces (transform only). With `shimmer`, a moon
 * and its broken reflection flickering on the water.
 */
export default function Waves({ density, speed, motion, params }: SceneAmbientProps) {
  const { ref, flags, rate, count } = useCssLayer<HTMLDivElement>(speed, motion)
  const n = Math.max(2, count(3, 4, density))
  const shimmer = flagParam(params, 'shimmer')
  return (
    <div ref={ref} className={`${styles.layer} ${styles.sea}`} {...flags} aria-hidden="true">
      {shimmer && (
        <>
          <span className={styles.moon} />
          <span className={styles.reflection} style={{ '--dur': seconds(3, rate) } as CSSProperties} />
        </>
      )}
      {Array.from({ length: n }, (_, i) => (
        <svg
          key={i}
          className={styles.wave}
          viewBox="0 0 2880 140"
          preserveAspectRatio="none"
          style={{ '--i': i, '--n': n, '--dur': seconds(34 - i * 7, rate) } as CSSProperties}
        >
          <path d={WAVE} />
        </svg>
      ))}
    </div>
  )
}
