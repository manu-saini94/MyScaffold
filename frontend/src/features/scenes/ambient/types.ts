import type { Painter, Tune } from '../../worlds/ambient/draw'
import type { MotionLevel } from './budget'

/** Ambient colours resolved from the theme (canvas cannot read var()): the ambient colour, the accent, the glow. */
export interface SceneColours {
  accent: string
  accent2: string
  glow: string
}

export type AmbientParams = Readonly<Record<string, number | boolean | string>>

/** What every ambient layer receives: the theme's ambient block and motion level, colours resolved for the mode. */
export interface SceneAmbientProps {
  colours: SceneColours
  /** 0..1; 0.5 is the layer's designed density. */
  density: number
  /** 0..3; 1 is the designed speed, 0 holds a still frame. */
  speed: number
  params: AmbientParams
  motion: MotionLevel
}

/** The Phase 1 knobs plus the theme's params, for the painters that read more (flicker, scratches, depth...). */
export interface SceneTune extends Tune {
  params: AmbientParams
}

/** A canvas painter for a scene layer; the Phase 1 painters fit (they ignore what they do not read). */
export type ScenePainterFactory = (w: number, h: number, count: number, colours: SceneColours, tune: SceneTune) => Painter

/** A number param, clamped; `fallback` when absent or not a number. */
export function numParam(params: AmbientParams, key: string, fallback: number, min = 0, max = 1): number {
  const v = params[key]
  return typeof v === 'number' ? Math.min(max, Math.max(min, v)) : fallback
}

/** A flag param: true, or a positive number. */
export function flagParam(params: AmbientParams, key: string): boolean {
  const v = params[key]
  return v === true || (typeof v === 'number' && v > 0)
}

/** The tune a layer's painters get from the theme params. */
export function tuneFrom(params: AmbientParams): SceneTune {
  return {
    params,
    wind: numParam(params, 'wind', 0, -1, 1),
    gusts: flagParam(params, 'gusts'),
    glowPulse: flagParam(params, 'glowPulse'),
    skyBlend: numParam(params, 'skyBlend', 0.6),
  }
}
