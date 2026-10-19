import type { JourneyWorld } from '../worlds.config'

export const TRANSITION_IDS = ['portal', 'color-morph', 'crossfade'] as const
export type TransitionId = (typeof TRANSITION_IDS)[number]

/**
 * Everything an effect needs. `from` and `to` are the two mounted world layers (`to` on top), both absolutely filling
 * `container`. `origin` is the clicked card's rect in viewport coordinates; `duration` overrides the effect's default.
 */
export interface TransitionContext {
  from: HTMLElement
  to: HTMLElement
  container: HTMLElement
  fromWorld: JourneyWorld
  toWorld: JourneyWorld
  reducedMotion: boolean
  origin?: DOMRect
  duration?: number
}

/**
 * Resolves once the effect is over. On resolve `to` must look exactly like its resting style (the stage unmounts
 * `from` next); `from` may be left in any state. Effects remove any element they add to `container`.
 */
export type Transition = (ctx: TransitionContext) => Promise<void>

export interface TransitionEntry {
  id: TransitionId
  label: string
  /** Default length in ms. */
  duration: number
  run: Transition
}
