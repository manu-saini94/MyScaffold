import { EASE_IN_OUT, play } from './play'
import type { TransitionContext, TransitionEntry } from './types'
import styles from './Portal.module.scss'

/** Where the portal opens, relative to the container, and the radius that reaches its farthest corner. */
export function portalGeometry(container: DOMRect, origin?: DOMRect): { x: number; y: number; radius: number } {
  const x = origin ? origin.left + origin.width / 2 - container.left : container.width / 2
  const y = origin ? origin.top + origin.height / 2 - container.top : container.height / 2
  const radius = Math.hypot(Math.max(x, container.width - x), Math.max(y, container.height - y))
  return { x, y, radius: Math.ceil(radius) }
}

/** A glowing ring that rides the edge of the opening circle, in the next world's accent. */
function makeRing(ctx: TransitionContext, x: number, y: number, radius: number): HTMLElement {
  const ring = document.createElement('div')
  ring.className = styles.ring!
  ring.setAttribute('aria-hidden', 'true')
  const next = getComputedStyle(ctx.to)
  const s = ring.style
  s.left = `${x - radius}px`
  s.top = `${y - radius}px`
  s.width = `${radius * 2}px`
  s.height = `${radius * 2}px`
  s.setProperty('--ring', next.getPropertyValue('--journey-accent').trim() || 'currentColor')
  s.setProperty('--ring-glow', next.getPropertyValue('--journey-glow').trim() || 'currentColor')
  ctx.container.appendChild(ring)
  return ring
}

/**
 * The next world opens through a circle grown from the clicked card (clip-path), edged by a glowing ring, while the
 * current world swells and dims behind it. Default between Manu's, Anvi's and Our World.
 */
export const portal: TransitionEntry = {
  id: 'portal',
  label: 'Portal',
  duration: 1200,
  run: async (ctx) => {
    const ms = ctx.duration ?? portal.duration
    const { x, y, radius } = portalGeometry(ctx.container.getBoundingClientRect(), ctx.origin)
    const ring = makeRing(ctx, x, y, radius)
    const timing = { duration: ms, easing: EASE_IN_OUT }
    const open = play(ctx.to, [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${radius}px at ${x}px ${y}px)` }], timing)
    const glow = play(
      ring,
      [
        { transform: 'scale(0)', opacity: 0 },
        { transform: 'scale(0.12)', opacity: 1, offset: 0.12 },
        { transform: 'scale(0.75)', opacity: 1, offset: 0.75 },
        { transform: 'scale(1)', opacity: 0 },
      ],
      timing,
    )
    // the current world rushes toward the viewer and dims, as if the portal pulled us through (never shrinks: no edges)
    const sink = play(ctx.from, [{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(1.08)', filter: 'brightness(0.55)' }], timing)
    try {
      await Promise.all([open.done, glow.done, sink.done])
    } finally {
      ring.remove()
      open.cancel()
    }
  },
}
