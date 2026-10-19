import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

export const AMBIENT_IDS = ['starfield', 'petals', 'fireflies', 'merged', 'none'] as const
export type AmbientId = (typeof AMBIENT_IDS)[number]

export interface AmbientProps {
  /** Names the active colours (the site mode); a change re-reads the layer's accents. */
  tone: string
}

/** Each ambient layer is its own lazy chunk; 'none' draws nothing. */
export const AMBIENTS: Readonly<Record<Exclude<AmbientId, 'none'>, LazyExoticComponent<ComponentType<AmbientProps>>>> = {
  starfield: lazy(() => import('./Starfield')),
  petals: lazy(() => import('./Petals')),
  fireflies: lazy(() => import('./Fireflies')),
  merged: lazy(() => import('./MergedSky')),
}

export function isAmbientId(value: unknown): value is AmbientId {
  return typeof value === 'string' && (AMBIENT_IDS as readonly string[]).includes(value)
}
