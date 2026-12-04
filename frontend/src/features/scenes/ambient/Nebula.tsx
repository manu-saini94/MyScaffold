import type { CSSProperties } from 'react'
import { ParticleField } from './ParticleField'
import { seconds, useCssLayer } from './cssLayer'
import { flagParam, type SceneAmbientProps } from './types'
import styles from './Ambient.module.scss'

/** Slow nebula clouds (pre-blurred gradients turning on transform), and with `twinkle` a field of twinkling stars. */
export default function Nebula(props: SceneAmbientProps) {
  const { density, speed, motion, params } = props
  const { ref, flags, rate, count } = useCssLayer<HTMLDivElement>(speed, motion)
  const n = count(3, 4, density)
  return (
    <>
      <div ref={ref} className={`${styles.layer} ${styles.nebula}`} {...flags} aria-hidden="true">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className={styles.nebulaCloud} style={{ '--i': i, '--dur': seconds(40 + i * 12, rate) } as CSSProperties} />
        ))}
      </div>
      {flagParam(params, 'twinkle') && <ParticleField preset="twinkles" {...props} />}
    </>
  )
}
