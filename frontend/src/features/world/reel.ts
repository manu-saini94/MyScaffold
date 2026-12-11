import type { ClipEffects, ClipFilter, ClipRef, ClipTransition } from '../../types/api'

/** Mirrors ClipEffects on the server (backend/src/test/resources/clip-vocabulary.json). */
export const CLIP_FILTERS = ['NONE', 'WARM', 'COOL', 'MONO', 'SEPIA', 'VIVID', 'DREAM'] as const
export const CLIP_TRANSITIONS = ['CUT', 'FADE', 'SLIDE', 'ZOOM', 'WIPE'] as const
/** The shortest part of a video a trim may leave. */
export const MIN_PLAYED_MS = 1000

export const FILTER_LABELS: Record<ClipFilter, string> = {
  NONE: 'As filmed',
  WARM: 'Warm',
  COOL: 'Cool',
  MONO: 'Black and white',
  SEPIA: 'Old photograph',
  VIVID: 'Vivid',
  DREAM: 'Soft dream',
}

export const TRANSITION_LABELS: Record<ClipTransition, string> = {
  CUT: 'Straight cut',
  FADE: 'Fade in',
  SLIDE: 'Slide in',
  ZOOM: 'Zoom in',
  WIPE: 'Wipe across',
}

export const FILTER_CSS: Record<ClipFilter, string> = {
  NONE: 'none',
  WARM: 'sepia(0.25) saturate(1.2) hue-rotate(-8deg)',
  COOL: 'saturate(0.95) hue-rotate(12deg) brightness(1.03)',
  MONO: 'grayscale(1) contrast(1.08)',
  SEPIA: 'sepia(0.8) contrast(0.95)',
  VIVID: 'saturate(1.45) contrast(1.08)',
  DREAM: 'brightness(1.1) saturate(1.15) contrast(0.9)',
}

export const PLAIN_EFFECTS: ClipEffects = { filter: 'NONE', transition: 'CUT', trimStartMs: 0, trimEndMs: null }

/** The part of the video that plays, in seconds; `end` null means to the end of the file. */
export function playedWindow(clip: Pick<ClipRef, 'effects'>): { start: number; end: number | null } {
  const { trimStartMs, trimEndMs } = clip.effects ?? PLAIN_EFFECTS
  return { start: trimStartMs / 1000, end: trimEndMs === null ? null : trimEndMs / 1000 }
}
