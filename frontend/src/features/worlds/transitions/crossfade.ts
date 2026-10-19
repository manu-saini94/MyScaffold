import { EASE_IN_OUT, play, REDUCED_MS } from './play'
import type { TransitionEntry } from './types'

/** The fallback and the reduced-motion effect: the next world fades in over the current one. Opacity only. */
export const crossfade: TransitionEntry = {
  id: 'crossfade',
  label: 'Crossfade',
  duration: 700,
  run: async ({ to, reducedMotion, duration }) => {
    const ms = reducedMotion ? REDUCED_MS : (duration ?? crossfade.duration)
    const fade = play(to, [{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: EASE_IN_OUT })
    await fade.done
    fade.cancel()
  },
}
