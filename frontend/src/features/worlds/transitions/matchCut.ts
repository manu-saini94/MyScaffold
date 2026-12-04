import { reducedCrossfade } from './crossfade'
import { EASE_IN_OUT, timeline } from './play'
import type { TransitionEntry } from './types'

/** The cut: one frame, mid-move. */
const CUT = 0.5
/** Scaled by 1.08 about its centre a layer overhangs 4% on each side, so a 4% drift never shows an edge. */
const OUT = 'translateX(-4%) scale(1.08)'
const IN = 'translateX(4%) scale(1.08)'

/**
 * A match cut: the current scene drifts left and swells, and at the halfway mark the next scene takes over mid-move,
 * already drifting the same way, and settles. The motion carries straight through a hard cut. Transform and opacity
 * only; the drift never uncovers an edge.
 */
export const matchCut: TransitionEntry = {
  id: 'match-cut',
  label: 'Match cut',
  duration: 1000,
  easing: EASE_IN_OUT,
  run: async (ctx) => {
    const reduced = reducedCrossfade(ctx)
    if (reduced) return reduced
    const t = timeline(ctx)
    t.play(ctx.from, [{ transform: 'none' }, { transform: OUT, offset: CUT }, { transform: OUT }])
    t.play(ctx.to, [
      { transform: IN, opacity: 0 },
      { transform: IN, opacity: 0, offset: CUT },
      { transform: IN, opacity: 1, offset: CUT },
      { transform: 'none', opacity: 1 },
    ])
    await t.settle()
  },
}
