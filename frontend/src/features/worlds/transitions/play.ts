/**
 * Web Animations helpers shared by the effects. Without WAAPI (old browsers, jsdom) every animation is a no-op that
 * resolves at once, so a transition can never hang the stage.
 */

export interface Played {
  /** Resolves when the animation ends or is cancelled; never rejects. */
  done: Promise<void>
  /** Drops the animation's effect: the element returns to its resting style. */
  cancel: () => void
}

const NONE: Played = { done: Promise.resolve(), cancel: () => undefined }

export function play(el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions): Played {
  if (typeof el.animate !== 'function') return NONE
  const animation = el.animate(keyframes, { fill: 'both', ...options })
  return {
    done: animation.finished.then(
      () => undefined,
      () => undefined, // cancelled (element removed, stage unmounted)
    ),
    cancel: () => animation.cancel(),
  }
}

/** Easing for entrances: fast start, long soft landing. */
export const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)'
export const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)'

/** Reduced motion keeps transitions short: a quick fade, no travel. */
export const REDUCED_MS = 240
