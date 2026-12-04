import { Suspense } from 'react'
import { ParticleFieldLazy, RuneRingLazy, SCENE_AMBIENTS, type SceneAmbientId } from './registry'
import { flagParam, type SceneAmbientProps } from './types'
import styles from './Ambient.module.scss'

interface AmbientLayerProps extends SceneAmbientProps {
  layer: SceneAmbientId
}

/** The theme's ambient layer (lazy), plus the glowing rune ring when the params ask for it on another layer. */
export function AmbientLayer({ layer, ...ambient }: AmbientLayerProps) {
  if (layer === 'none') return null
  const entry = SCENE_AMBIENTS[layer]
  const ring = layer !== 'rune-ring' && flagParam(ambient.params, 'runeRing')
  return (
    <div className={styles.ambient} data-ambient={layer}>
      <Suspense fallback={null}>
        {entry.kind === 'particles' ? <ParticleFieldLazy preset={entry.preset} {...ambient} /> : <entry.component {...ambient} />}
        {ring && <RuneRingLazy {...ambient} />}
      </Suspense>
    </div>
  )
}
