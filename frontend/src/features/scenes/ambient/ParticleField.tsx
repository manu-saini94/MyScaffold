import { useSceneCanvas, type CanvasKnobs } from './canvasRun'
import { PARTICLE_PRESETS, type ParticlePresetId } from './presets'
import type { SceneAmbientProps } from './types'
import styles from './Ambient.module.scss'

export interface ParticleFieldProps extends SceneAmbientProps, CanvasKnobs {
  preset: ParticlePresetId
}

/** The shared canvas engine for every particle-type ambient layer; `preset` picks the painter and its density. */
export function ParticleField({ preset, fps, dprCap, hold, ...ambient }: ParticleFieldProps) {
  const { factory, sizing } = PARTICLE_PRESETS[preset]
  const ref = useSceneCanvas(factory, ambient, sizing, { fps, dprCap, hold })
  return <canvas ref={ref} className={styles.canvas} data-preset={preset} aria-hidden="true" />
}

export default ParticleField
