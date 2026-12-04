import type { ThemeDefinition } from '../../scenes/theme/schema'

/** The transitions the registry implements (docs/our-world-plan.md, Part D; docs/transitions.md). */
export const TRANSITION_IDS = [
  'crossfade', 'color-morph', 'portal', 'typewriter', 'match-cut', 'letter-reveal', 'zoom-through', 'shutter',
  'liquid-wipe', 'bloom', 'film-burn', 'particle-dissolve', 'camera-parallax', 'svg-morph', 'page-turn',
  'magnetic-cursor',
] as const
export type TransitionId = (typeof TRANSITION_IDS)[number]

/** The heavier effects, each its own lazy chunk (registry.ts, lazy.ts). */
export const LAZY_TRANSITIONS = ['particle-dissolve', 'camera-parallax', 'svg-morph', 'page-turn', 'magnetic-cursor'] as const

/** Where an effect opens from, in viewport coordinates (a DOMRect fits). */
export type OriginRect = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>

/**
 * Everything an effect needs. `from` and `to` are the two mounted layers (`to` on top), both absolutely filling
 * `container`. `fromTheme`/`toTheme` are the two scenes' parsed themes, null for none (journey worlds, plain chapters).
 * `durationMs` and `easing` (a CSS easing) are the clock every animation of the effect runs on; the stage runs the
 * theme morph on the same clock. `origin` is the clicked card; `title` the next scene's title. Aborting `signal` stops
 * the effect at once: its animations cancel, its elements go, and it resolves.
 */
export interface TransitionContext {
  from: HTMLElement
  to: HTMLElement
  container: HTMLElement
  fromTheme: ThemeDefinition | null
  toTheme: ThemeDefinition | null
  reducedMotion: boolean
  durationMs: number
  easing: string
  origin?: OriginRect
  title?: string
  signal?: AbortSignal
}

/**
 * Resolves once the effect is over (or aborted). On resolve `to` must look exactly like its resting style (the stage
 * unmounts `from` next); `from` may be left in any state. Effects remove every element they add to `container`.
 */
export type Transition = (ctx: TransitionContext) => Promise<void>

export interface TransitionEntry {
  id: TransitionId
  label: string
  /** Default length in ms, when neither the chapter nor its theme sets one. */
  duration: number
  /** Default CSS easing, when the chapter sets none. */
  easing: string
  run: Transition
  /**
   * Lazy effects only: loads the effect's chunk. Never rejects; resolves once it loaded, failed or took too long. The
   * stages await it before mounting the next scene, so the first frame painted is already the effect's.
   */
  preload?: () => Promise<void>
}
