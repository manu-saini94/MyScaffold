import { colorMorph } from './colorMorph'
import { crossfade } from './crossfade'
import { portal } from './portal'
import { TRANSITION_IDS, type TransitionEntry, type TransitionId } from './types'

/** Every stage transition by id. Adding one: its own file exporting a TransitionEntry, plus a line here (docs/worlds.md). */
export const TRANSITIONS: Readonly<Record<TransitionId, TransitionEntry>> = {
  portal,
  'color-morph': colorMorph,
  crossfade,
}

export function isTransitionId(value: unknown): value is TransitionId {
  return typeof value === 'string' && (TRANSITION_IDS as readonly string[]).includes(value)
}

/** The effect to run: the requested one, or the crossfade under reduced motion or for an unknown id. */
export function resolveTransition(id: string, reducedMotion: boolean): TransitionEntry {
  if (reducedMotion || !isTransitionId(id)) return crossfade
  return TRANSITIONS[id]
}
