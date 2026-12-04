import { EASING_IDS, TRANSITION_MS_MAX, TRANSITION_MS_MIN, type EasingId, type ThemeDefinition } from '../../scenes/theme/schema'
import { EASE_IN_OUT, REDUCED_MS } from './play'
import { resolveTransition } from './registry'
import type { TransitionEntry } from './types'

/** The CSS easing of every EasingId of the vocabulary (the server names them; the frontend owns the curves). */
export const EASINGS: Readonly<Record<EasingId, string>> = {
  linear: 'linear',
  ease: 'ease',
  'ease-in': 'ease-in',
  'ease-out': 'ease-out',
  'ease-in-out': 'ease-in-out',
  'ease-out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
  'ease-in-out-cubic': 'cubic-bezier(0.65, 0, 0.35, 1)',
  'back-out': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
}

/** The CSS easing for an EasingId, or null for none or an id outside the vocabulary. */
export function easingCss(id: string | null | undefined): string | null {
  return id && (EASING_IDS as readonly string[]).includes(id) ? EASINGS[id as EasingId] : null
}

const validMs = (ms: number | null | undefined): number | null =>
  typeof ms === 'number' && Number.isInteger(ms) && ms >= TRANSITION_MS_MIN && ms <= TRANSITION_MS_MAX ? ms : null

/** What a scene asks for: its own transition settings (each optional) and its theme. */
export interface SceneTransitionChoice {
  transitionIn?: string | null
  transitionMs?: number | null
  transitionEasing?: string | null
  theme: ThemeDefinition | null
}

export interface ResolvedTransition {
  entry: TransitionEntry
  durationMs: number
  easing: string
}

/**
 * The transition that brings a scene in, each part in the same order: the scene's own setting, then its theme's
 * default (themes carry no easing), then the effect's own. An id the registry lacks is the crossfade at the chosen
 * length and easing. Reduced motion is always the short crossfade.
 */
export function resolveSceneTransition(choice: SceneTransitionChoice, reducedMotion: boolean): ResolvedTransition {
  const id = choice.transitionIn || choice.theme?.defaultTransition || 'crossfade'
  const entry = resolveTransition(id, reducedMotion)
  if (reducedMotion) return { entry, durationMs: REDUCED_MS, easing: EASE_IN_OUT }
  return {
    entry,
    durationMs: validMs(choice.transitionMs) ?? validMs(choice.theme?.defaultTransitionMs) ?? entry.duration,
    easing: easingCss(choice.transitionEasing) ?? entry.easing,
  }
}
