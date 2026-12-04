import { reducedCrossfade } from './crossfade'
import { accentOf, centreOf, EASE_IN_OUT, glowOf, timeline } from './play'
import type { OriginRect, TransitionEntry } from './types'
import styles from './Portal.module.scss'

/** Where the portal opens, relative to the container, and the radius that reaches its farthest corner. */
export function portalGeometry(container: DOMRect, origin?: OriginRect): { x: number; y: number; radius: number } {
  const { x, y } = centreOf(container, origin)
  const radius = Math.hypot(Math.max(x, container.width - x), Math.max(y, container.height - y))
  return { x, y, radius: Math.ceil(radius) }
}

/**
 * The next scene opens through a circle grown from the clicked card (clip-path), edged by a glowing ring in the next
 * scene's accent, while the current one swells and dims behind it. Our World's entrance.
 */
export const portal: TransitionEntry = {
  id: 'portal',
  label: 'Portal',
  duration: 1200,
  easing: EASE_IN_OUT,
  run: async (ctx) => {
    const reduced = reducedCrossfade(ctx)
    if (reduced) return reduced
    const { x, y, radius } = portalGeometry(ctx.container.getBoundingClientRect(), ctx.origin)
    const t = timeline(ctx)
    const ring = t.add('div', styles.ring!)
    const s = ring.style
    s.left = `${x - radius}px`
    s.top = `${y - radius}px`
    s.width = `${radius * 2}px`
    s.height = `${radius * 2}px`
    s.setProperty('--ring', accentOf(ctx.to))
    s.setProperty('--ring-glow', glowOf(ctx.to))
    t.play(ctx.to, [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${radius}px at ${x}px ${y}px)` }])
    t.play(ring, [
      { transform: 'scale(0)', opacity: 0 },
      { transform: 'scale(0.12)', opacity: 1, offset: 0.12 },
      { transform: 'scale(0.75)', opacity: 1, offset: 0.75 },
      { transform: 'scale(1)', opacity: 0 },
    ])
    // the current scene rushes toward the viewer and dims, as if the portal pulled us through (never shrinks: no edges)
    t.play(ctx.from, [{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(1.08)', filter: 'brightness(0.55)' }])
    await t.settle()
  },
}
