import { finePointer } from '../../scenes/theme/cursor/gate'
import { reducedCrossfade } from './crossfade'
import { centreOf, eachFrame, lightEffects, paintFx, timeline } from './play'
import type { Transition } from './types'
import styles from './Phase3.module.scss'

/** The share of the way to the pointer the pull point closes each frame (the lerp). */
export const PULL = 0.16
/** The next scene starts at this size and grows to full. */
export const START_SCALE = 0.12

export interface Point {
  x: number
  y: number
}

/** `from` moved `k` of the way toward `to`. */
export function lerpPoint(from: Point, to: Point, k: number): Point {
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }
}

/**
 * The next scene's transform at `p` (0..1) with its centre pulled to `point`: small at the point, full size and
 * back in place by the end (`none` exactly at 1).
 */
export function pulledTransform(point: Point, centre: Point, p: number): string {
  if (p >= 1) return 'none'
  const scale = START_SCALE + (1 - START_SCALE) * p
  const dx = (point.x - centre.x) * (1 - p)
  const dy = (point.y - centre.y) * (1 - p)
  return `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${scale.toFixed(4)})`
}

/** Puts back the element's own style attribute exactly as it was (none stays none). */
function restoreStyle(el: HTMLElement, style: string | null): void {
  if (style === null) el.removeAttribute('style')
  else el.setAttribute('style', style)
}

/**
 * The next scene is drawn out of the cursor: it starts small at the clicked card and grows to fill the stage, its
 * centre pulled toward the pointer as if by a magnet (pointermove plus a rAF lerp, on transform). Only a hovering,
 * fine pointer (a mouse or trackpad) pulls; on touch it grows from the tapped card (or the centre) without
 * following, and phones and low-end devices go without the ring and the dimming.
 */
export const magneticCursor: Transition = async (ctx) => {
  const reduced = reducedCrossfade(ctx)
  if (reduced) return reduced
  const stage = ctx.container.getBoundingClientRect()
  const centre = { x: stage.width / 2, y: stage.height / 2 }
  let point = centreOf(stage, ctx.origin)
  let target = point
  const onMove = (e: PointerEvent) => {
    target = { x: e.clientX - stage.left, y: e.clientY - stage.top }
  }
  const follow = finePointer()
  if (follow) window.addEventListener('pointermove', onMove, { passive: true })
  const style = ctx.to.getAttribute('style')
  const light = lightEffects()
  const t = timeline(ctx)
  const ring = light ? null : t.add('div', styles.ring!)
  if (ring) paintFx(ring, ctx.to)

  const draw = (p: number) => {
    point = lerpPoint(point, target, PULL)
    ctx.to.style.transform = pulledTransform(point, centre, p)
    if (ring) ring.style.transform = `translate(${point.x.toFixed(1)}px, ${point.y.toFixed(1)}px)`
  }
  draw(0)
  try {
    const driver = t.play(ctx.to, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1 }])
    if (ring) t.play(ring, [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }])
    if (!light) t.play(ctx.from, [{ filter: 'brightness(1)' }, { filter: 'brightness(0.6)' }])
    eachFrame(driver, draw)
    await t.settle()
  } finally {
    if (follow) window.removeEventListener('pointermove', onMove)
    restoreStyle(ctx.to, style)
  }
}
