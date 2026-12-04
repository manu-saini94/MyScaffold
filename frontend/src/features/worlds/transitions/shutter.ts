import { reducedCrossfade } from './crossfade'
import { EASE_IN_OUT, paintFx, timeline } from './play'
import type { TransitionEntry } from './types'
import styles from './Transitions.module.scss'

export const BLADES = 6
/** Shut at the halfway mark: the cut happens behind closed blades. */
const SHUT = 0.5
/** The iris turns this far while it closes, and as far again while it opens. */
const TWIST = 30

/**
 * Blade `i`'s transform with the iris open by `gap` px (its inradius): blade `i` covers the half-plane `gap` px from
 * the centre along its own angle, so six of them leave a hexagonal opening, and none at gap 0.
 */
export function bladeTransform(i: number, gap: number, twist: number): string {
  return `rotate(${(360 / BLADES) * i + twist}deg) translateX(${gap}px)`
}

/**
 * A camera shutter: six blades sweep in from the edges and twist shut over the current scene; behind them the next
 * scene takes its place, and they twist open again. Transform and opacity only.
 */
export const shutter: TransitionEntry = {
  id: 'shutter',
  label: 'Shutter',
  duration: 1100,
  easing: EASE_IN_OUT,
  run: async (ctx) => {
    const reduced = reducedCrossfade(ctx)
    if (reduced) return reduced
    const { width, height } = ctx.container.getBoundingClientRect()
    const open = Math.ceil(Math.hypot(width, height) / 2) + 2
    const t = timeline(ctx)
    const holder = t.add('div', styles.shutter!)
    paintFx(holder, ctx.to)
    for (let i = 0; i < BLADES; i++) {
      const blade = document.createElement('div')
      blade.className = styles.blade!
      const s = blade.style
      // as long as the opening is wide and twice as tall, centred on the left edge's midpoint
      s.left = `${width / 2}px`
      s.top = `${height / 2 - open * 2}px`
      s.width = `${open * 2}px`
      s.height = `${open * 4}px`
      holder.appendChild(blade)
      t.play(blade, [
        { transform: bladeTransform(i, open, 0) },
        { transform: bladeTransform(i, 0, TWIST), offset: SHUT },
        { transform: bladeTransform(i, open, TWIST * 2) },
      ])
    }
    t.play(ctx.to, [{ opacity: 0 }, { opacity: 0, offset: SHUT }, { opacity: 1, offset: SHUT }, { opacity: 1 }])
    await t.settle()
  },
}
