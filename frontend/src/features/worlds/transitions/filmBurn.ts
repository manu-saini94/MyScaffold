import { reducedCrossfade } from './crossfade'
import { EASE_IN_OUT, paintFx, timeline } from './play'
import type { TransitionEntry } from './types'
import styles from './Transitions.module.scss'

/** The frame has burnt through here: the cut hides under the flare. */
const CUT = 0.5

/**
 * A film burn: warm burn holes creep in from the edges with a projector flicker, the current frame scorches toward
 * sepia, a white-hot flare covers the cut, and the next scene comes up out of it still warm. CSS gradients and one
 * static mask only (no image); opacity, transform and filter animate.
 */
export const filmBurn: TransitionEntry = {
  id: 'film-burn',
  label: 'Film burn',
  duration: 1600,
  easing: EASE_IN_OUT,
  run: async (ctx) => {
    const reduced = reducedCrossfade(ctx)
    if (reduced) return reduced
    const t = timeline(ctx)
    const burn = t.add('div', styles.burn!)
    const flare = t.add('div', styles.flare!)
    paintFx(burn, ctx.to)
    paintFx(flare, ctx.to)
    t.play(burn, [
      { opacity: 0, transform: 'scale(1.3)' },
      { opacity: 0.75, transform: 'scale(1.18)', offset: 0.15 },
      { opacity: 0.45, transform: 'scale(1.12)', offset: 0.22 },
      { opacity: 0.95, transform: 'scale(1.04)', offset: 0.38 },
      { opacity: 1, transform: 'scale(1)', offset: CUT },
      { opacity: 0, transform: 'scale(0.96)' },
    ])
    t.play(flare, [{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 0.95, offset: CUT }, { opacity: 0 }])
    t.play(ctx.from, [{ filter: 'sepia(0) brightness(1)' }, { filter: 'sepia(0.7) brightness(1.5)' }], 0, CUT)
    t.play(ctx.to, [
      { opacity: 0, filter: 'sepia(0.6) brightness(1.6)' },
      { opacity: 0, filter: 'sepia(0.6) brightness(1.6)', offset: CUT },
      { opacity: 1, filter: 'sepia(0.6) brightness(1.6)', offset: CUT },
      { opacity: 1, filter: 'sepia(0) brightness(1)' },
    ])
    await t.settle()
  },
}
