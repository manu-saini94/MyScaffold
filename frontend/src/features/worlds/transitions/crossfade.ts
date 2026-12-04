import { EASE_IN_OUT, REDUCED_MS, timeline } from './play'
import type { TransitionContext, TransitionEntry } from './types'

/** The fallback and the reduced-motion effect: the next scene fades in over the current one. Opacity only. */
export const crossfade: TransitionEntry = {
  id: 'crossfade',
  label: 'Crossfade',
  duration: 700,
  easing: EASE_IN_OUT,
  run: async (ctx) => {
    const t = timeline(ctx.reducedMotion ? { ...ctx, durationMs: REDUCED_MS } : ctx)
    t.play(ctx.to, [{ opacity: 0 }, { opacity: 1 }])
    await t.settle()
  },
}

/** Every effect's reduced-motion path: the short crossfade instead of its own motion. */
export function reducedCrossfade(ctx: TransitionContext): Promise<void> | null {
  return ctx.reducedMotion ? crossfade.run(ctx) : null
}
