import { reducedCrossfade } from './crossfade'
import { EASE_IN_OUT, timeline } from './play'
import type { TransitionEntry } from './types'

/** Points along the wave front, and the keyframes it is sampled at (every keyframe has the same point count). */
const POINTS = 24
const FRAMES = 8
/** The wave's height (% of the container) and how many crests span its width. */
const AMPLITUDE = 6
const CRESTS = 1.5

/**
 * The clip polygon with the wave front at progress `p` (0: below the bottom edge, nothing shows; 1: above the top,
 * everything shows). The crests drift sideways as the front rises, and calm down near both ends.
 */
export function wavePolygon(p: number): string {
  const calm = Math.sin(Math.PI * p)
  const level = 100 + AMPLITUDE - p * (100 + AMPLITUDE * 2)
  const front: string[] = []
  for (let i = POINTS; i >= 0; i--) {
    const x = (i / POINTS) * 100
    const y = level + AMPLITUDE * calm * Math.sin((i / POINTS) * CRESTS * 2 * Math.PI + p * 3 * Math.PI)
    front.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`)
  }
  return `polygon(0% 100%, 100% 100%, ${front.join(', ')})`
}

/**
 * A liquid wipe: the next scene rises over the current one behind a rolling wave front (one clip-path polygon,
 * sampled at a few keyframes the browser interpolates), while the current one sinks a little. Clip-path and
 * transform only.
 */
export const liquidWipe: TransitionEntry = {
  id: 'liquid-wipe',
  label: 'Liquid wipe',
  duration: 1300,
  easing: EASE_IN_OUT,
  run: async (ctx) => {
    const reduced = reducedCrossfade(ctx)
    if (reduced) return reduced
    const t = timeline(ctx)
    const frames = Array.from({ length: FRAMES + 1 }, (_, k) => ({ clipPath: wavePolygon(k / FRAMES) }))
    t.play(ctx.to, frames)
    t.play(ctx.from, [{ transform: 'translateY(0)' }, { transform: 'translateY(-3%)' }])
    await t.settle()
  },
}
