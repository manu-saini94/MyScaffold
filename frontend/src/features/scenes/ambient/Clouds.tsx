import type { CSSProperties } from 'react'
import { jitter, seconds, useCssLayer } from './cssLayer'
import { numParam, type SceneAmbientProps } from './types'
import styles from './Ambient.module.scss'

/** Watercolour clouds drifting across on the wind (CSS transform); a stronger wind blows them faster. */
export default function Clouds({ density, speed, motion, params }: SceneAmbientProps) {
  const { ref, flags, rate, count } = useCssLayer<HTMLDivElement>(speed, motion)
  const wind = numParam(params, 'wind', 0.2, -1, 1)
  const n = count(4, 8, density)
  const pace = rate * (0.5 + Math.abs(wind) * 2)
  return (
    <div ref={ref} className={`${styles.layer} ${styles.cloudBank}`} data-reverse={wind < 0 ? '' : undefined} {...flags} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const base = 70 + (i % 3) * 25
        const style = {
          '--y': `${Math.round(4 + jitter(i) * 58)}%`,
          '--s': (0.6 + jitter(i, 2) * 0.7).toFixed(2),
          // where the cloud rests when the layer is still (reduced motion, speed 0)
          '--x': `${Math.round(-10 + jitter(i, 5) * 85)}vw`,
          '--dur': seconds(base, pace),
          // spread along the path from the first frame
          '--delay': `-${((base / pace) * (i / n)).toFixed(2)}s`,
        } as CSSProperties
        return <span key={i} className={styles.cloud} style={style} />
      })}
    </div>
  )
}
