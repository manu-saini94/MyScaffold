import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { SCENE_AMBIENT_IDS } from '../theme/schema'
import type { ParticlePresetId } from './presets'
import type { SceneAmbientProps } from './types'

export type SceneAmbientId = (typeof SCENE_AMBIENT_IDS)[number]

type Bespoke = LazyExoticComponent<ComponentType<SceneAmbientProps>>

/** A particle kind runs on the shared ParticleField with a preset; the rest are bespoke layers (CSS where lighter). */
export type AmbientEntry = { kind: 'particles'; preset: ParticlePresetId } | { kind: 'bespoke'; component: Bespoke }

/** One lazy chunk for every particle layer (the engine is shared). */
export const ParticleFieldLazy = lazy(() => import('./ParticleField'))
export const RuneRingLazy: Bespoke = lazy(() => import('./RuneRing'))

const particles = (preset: ParticlePresetId): AmbientEntry => ({ kind: 'particles', preset })
const bespoke = (component: Bespoke): AmbientEntry => ({ kind: 'bespoke', component })

/**
 * Every ambient id of the scene vocabulary (scene-vocabulary.json) but 'none', which draws nothing. A param that adds
 * a companion (`runeRing` on the starfield) is handled by AmbientLayer.
 */
export const SCENE_AMBIENTS: Readonly<Record<Exclude<SceneAmbientId, 'none'>, AmbientEntry>> = {
  starfield: particles('starfield'),
  petals: particles('petals'),
  fireflies: particles('fireflies'),
  merged: particles('merged'),
  blossoms: particles('blossoms'),
  bokeh: particles('bokeh'),
  snow: particles('snow'),
  rain: particles('rain'),
  dust: particles('dust'),
  lanterns: particles('lanterns'),
  embers: particles('embers'),
  hearts: particles('hearts'),
  aurora: bespoke(lazy(() => import('./Aurora'))),
  clouds: bespoke(lazy(() => import('./Clouds'))),
  nebula: bespoke(lazy(() => import('./Nebula'))),
  waves: bespoke(lazy(() => import('./Waves'))),
  isles: bespoke(lazy(() => import('./Isles'))),
  'rune-ring': bespoke(RuneRingLazy),
  'glass-rain': bespoke(lazy(() => import('./GlassRain'))),
}
