import { reducedCrossfade } from './crossfade'
import { EASE_IN_OUT, paintFx, timeline } from './play'
import { portalGeometry } from './portal'
import type { TransitionEntry } from './types'
import styles from './Transitions.module.scss'

/** The burst is at its brightest here; the next scene is in place by then. */
const PEAK = 0.45

/**
 * A bloom: a glow bursts from the clicked card (or the centre) in the next scene's glow colour and floods the screen,
 * the current scene overexposes into it, and the next one comes up out of the light as it fades. The glow is a
 * pre-blurred radial gradient; transform, opacity and a brightness filter only.
 */
export const bloom: TransitionEntry = {
  id: 'bloom',
  label: 'Bloom',
  duration: 1400,
  easing: EASE_IN_OUT,
  run: async (ctx) => {
    const reduced = reducedCrossfade(ctx)
    if (reduced) return reduced
    const { x, y, radius } = portalGeometry(ctx.container.getBoundingClientRect(), ctx.origin)
    const t = timeline(ctx)
    const glow = t.add('div', styles.glow!)
    paintFx(glow, ctx.to)
    // twice the reach, so the gradient's bright core alone covers the farthest corner at the peak
    const size = radius * 4
    const s = glow.style
    s.left = `${x - size / 2}px`
    s.top = `${y - size / 2}px`
    s.width = `${size}px`
    s.height = `${size}px`
    t.play(glow, [
      { transform: 'scale(0.02)', opacity: 0 },
      { transform: 'scale(0.6)', opacity: 1, offset: PEAK },
      { transform: 'scale(1)', opacity: 0 },
    ])
    t.play(ctx.from, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.7)' }], 0, PEAK)
    t.play(ctx.to, [{ opacity: 0, filter: 'brightness(1.7)' }, { opacity: 1, filter: 'brightness(1.7)', offset: 0.1 }, { opacity: 1, filter: 'brightness(1)' }], PEAK * 0.8)
    await t.settle()
  },
}
