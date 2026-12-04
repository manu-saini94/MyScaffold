import type { CSSProperties } from 'react'
import { ParticleField } from './ParticleField'
import { numParam, type SceneAmbientProps } from './types'
import styles from './Ambient.module.scss'

/**
 * Rain on a window. Real refraction is too expensive, so it is faked: droplets condense and run down the glass over
 * thin rain behind it (canvas), under a condensation haze (`condensation` 0..1, a static CSS gradient).
 */
export default function GlassRain(props: SceneAmbientProps) {
  const condensation = numParam(props.params, 'condensation', 0)
  return (
    <>
      <ParticleField preset="glassDrops" {...props} />
      {condensation > 0 && <span className={styles.fog} style={{ '--fog': condensation } as CSSProperties} aria-hidden="true" />}
    </>
  )
}
