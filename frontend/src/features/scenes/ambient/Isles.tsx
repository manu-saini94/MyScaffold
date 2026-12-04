import type { CSSProperties } from 'react'
import { jitter, seconds, useCssLayer } from './cssLayer'
import { numParam, type SceneAmbientProps } from './types'
import styles from './Ambient.module.scss'

/** A floating island: a grassy top over a rocky underside, with two small trees. */
const ISLE =
  'M10 40 Q60 22 120 26 Q170 22 210 38 Q190 52 160 58 L130 96 Q120 108 112 96 L92 70 Q60 66 30 56 Z ' +
  'M70 30 l6 -22 l6 22 Z M150 28 l5 -16 l5 16 Z'

/**
 * Floating isles at three depths under a golden halo: each bobs on its own pace and the far ones drift less
 * (parallax). With `mist` (0..1), banks of mist drift between them.
 */
export default function Isles({ density, speed, motion, params }: SceneAmbientProps) {
  const { ref, flags, rate, count } = useCssLayer<HTMLDivElement>(speed, motion)
  const n = count(3, 5, density)
  const mist = numParam(params, 'mist', 0)
  return (
    <div ref={ref} className={`${styles.layer} ${styles.isles}`} {...flags} aria-hidden="true">
      <span className={styles.halo} />
      {Array.from({ length: n }, (_, i) => {
        const depth = i % 3 // 0 far, 2 near
        const style = {
          '--x': `${Math.round(6 + ((i * 0.37 + jitter(i) * 0.2) % 1) * 76)}%`,
          '--y': `${Math.round(18 + depth * 16 + jitter(i, 3) * 10)}%`,
          '--d': depth,
          '--dur': seconds(9 + (2 - depth) * 4, rate),
          '--drift': seconds(48 + (2 - depth) * 20, rate),
        } as CSSProperties
        return (
          <svg key={i} className={styles.isle} viewBox="0 0 220 110" style={style}>
            <path d={ISLE} />
          </svg>
        )
      })}
      {mist > 0 &&
        [0, 1].map((i) => (
          <span key={i} className={styles.mist} style={{ '--i': i, '--mist': mist, '--dur': seconds(30 + i * 12, rate) } as CSSProperties} />
        ))}
    </div>
  )
}
