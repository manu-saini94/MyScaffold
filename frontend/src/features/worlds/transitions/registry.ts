import { bloom } from './bloom'
import { colorMorph } from './colorMorph'
import { crossfade } from './crossfade'
import { filmBurn } from './filmBurn'
import { lazyTransition } from './lazy'
import { letterReveal } from './letterReveal'
import { liquidWipe } from './liquidWipe'
import { matchCut } from './matchCut'
import { EASE_IN_OUT } from './play'
import { portal } from './portal'
import { shutter } from './shutter'
import { typewriter } from './typewriterReveal'
import { TRANSITION_IDS, type TransitionEntry, type TransitionId } from './types'
import { zoomThrough } from './zoomThrough'

/*
 * The heavier effects, each its own chunk: only these dynamic imports name their files, so Vite splits each one off
 * the main bundle, and it loads the first time a stage is about to play it (lazy.ts).
 */
const particleDissolve = lazyTransition(
  { id: 'particle-dissolve', label: 'Particle dissolve', duration: 1800, easing: EASE_IN_OUT },
  () => import('./particleDissolve').then((m) => m.particleDissolve),
)
const cameraParallax = lazyTransition(
  { id: 'camera-parallax', label: 'Camera parallax', duration: 1400, easing: EASE_IN_OUT },
  () => import('./cameraParallax').then((m) => m.cameraParallax),
)
const svgMorph = lazyTransition(
  { id: 'svg-morph', label: 'SVG morph', duration: 1800, easing: EASE_IN_OUT },
  () => import('./svgMorph').then((m) => m.svgMorph),
)
const pageTurn = lazyTransition(
  { id: 'page-turn', label: 'Page turn', duration: 1500, easing: EASE_IN_OUT },
  () => import('./pageTurn').then((m) => m.pageTurn),
)
const magneticCursor = lazyTransition(
  { id: 'magnetic-cursor', label: 'Magnetic cursor', duration: 1400, easing: EASE_IN_OUT },
  () => import('./magneticCursor').then((m) => m.magneticCursor),
)

/** Every stage transition by id. Adding one: docs/transitions.md ("Add a transition"). */
export const TRANSITIONS: Readonly<Record<TransitionId, TransitionEntry>> = {
  crossfade,
  'color-morph': colorMorph,
  portal,
  typewriter,
  'match-cut': matchCut,
  'letter-reveal': letterReveal,
  'zoom-through': zoomThrough,
  shutter,
  'liquid-wipe': liquidWipe,
  bloom,
  'film-burn': filmBurn,
  'particle-dissolve': particleDissolve,
  'camera-parallax': cameraParallax,
  'svg-morph': svgMorph,
  'page-turn': pageTurn,
  'magnetic-cursor': magneticCursor,
}

/** The name the admin shows for a transition (its pickers list labels, not ids). */
export function transitionLabel(id: TransitionId): string {
  return TRANSITIONS[id].label
}

export function isTransitionId(value: unknown): value is TransitionId {
  return typeof value === 'string' && (TRANSITION_IDS as readonly string[]).includes(value)
}

/** The effect to run: the requested one, or the crossfade under reduced motion or for an unknown id. */
export function resolveTransition(id: string, reducedMotion: boolean): TransitionEntry {
  if (reducedMotion || !isTransitionId(id)) return crossfade
  return TRANSITIONS[id]
}
