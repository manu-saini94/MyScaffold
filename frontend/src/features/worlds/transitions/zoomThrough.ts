import { reducedCrossfade } from './crossfade'
import { centreOf, EASE_IN_OUT, lightEffects, timeline } from './play'
import type { TransitionEntry } from './types'

/**
 * Zoom through: the current scene rushes past the viewer from the clicked card (or the centre), fading and softening,
 * while the next one rises up out of the distance to its place. Transform, opacity and a light blur only (no blur
 * on phones and low-end devices: play.ts lightEffects).
 */
export const zoomThrough: TransitionEntry = {
  id: 'zoom-through',
  label: 'Zoom through',
  duration: 1100,
  easing: EASE_IN_OUT,
  run: async (ctx) => {
    const reduced = reducedCrossfade(ctx)
    if (reduced) return reduced
    const { x, y } = centreOf(ctx.container.getBoundingClientRect(), ctx.origin)
    const transformOrigin = `${x}px ${y}px`
    const t = timeline(ctx)
    // the softening blur is the one costly part: phones and low-end devices rush past without it
    const blur = lightEffects() ? [{}, {}] : [{ filter: 'blur(0px)' }, { filter: 'blur(4px)' }]
    t.play(
      ctx.from,
      [
        { transformOrigin, transform: 'scale(1)', opacity: 1, ...blur[0] },
        { transformOrigin, transform: 'scale(2.6)', opacity: 0, ...blur[1] },
      ],
      0,
      0.7,
    )
    t.play(
      ctx.to,
      [
        { transformOrigin, transform: 'scale(0.55)', opacity: 0 },
        { transformOrigin, transform: 'scale(1)', opacity: 1 },
      ],
      0.25,
    )
    await t.settle()
  },
}
