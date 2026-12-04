import { captionChars } from '../../story/timing'
import { reducedCrossfade } from './crossfade'
import { EASE_IN_OUT, paintFx, timeline } from './play'
import type { TransitionEntry } from './types'
import styles from './Transitions.module.scss'

/** The veil is up from here to TYPE_END... */
const VEIL_UP = 0.15
/** ...the title types itself out in between... */
const TYPE_END = 0.7
/** ...and the veil lifts off the next scene from here. */
const VEIL_LIFT = 0.75

/**
 * A veil in the next scene's colours closes over the current one, the next title types itself out on it letter by
 * letter (the story mode's caption rule: by code point), then the veil lifts off the next scene. Opacity only.
 */
export const typewriter: TransitionEntry = {
  id: 'typewriter',
  label: 'Typewriter',
  duration: 2200,
  easing: EASE_IN_OUT,
  run: async (ctx) => {
    const reduced = reducedCrossfade(ctx)
    if (reduced) return reduced
    const t = timeline(ctx)
    const veil = t.add('div', styles.veil!)
    paintFx(veil, ctx.to)
    const line = document.createElement('p')
    line.className = styles.typed!
    veil.appendChild(line)
    const chars = captionChars(ctx.title ?? '')
    const step = chars.length ? (TYPE_END - VEIL_UP) / chars.length : 0
    chars.forEach((char, i) => {
      const span = document.createElement('span')
      span.textContent = char
      line.appendChild(span)
      const at = VEIL_UP + i * step
      t.play(span, [{ opacity: 0 }, { opacity: 1 }], at, at + step)
    })
    t.play(veil, [{ opacity: 0 }, { opacity: 1, offset: VEIL_UP }, { opacity: 1, offset: VEIL_LIFT }, { opacity: 0 }])
    // the next scene swaps in while the veil hides both
    t.play(ctx.to, [{ opacity: 0 }, { opacity: 0, offset: VEIL_UP }, { opacity: 1, offset: VEIL_UP }, { opacity: 1 }])
    await t.settle()
  },
}
