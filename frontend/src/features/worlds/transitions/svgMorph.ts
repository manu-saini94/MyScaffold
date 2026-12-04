import { reducedCrossfade } from './crossfade'
import { centreOf, eachFrame, lightEffects, paintFx, timeline } from './play'
import { shapeAt } from './svgShapes'
import type { Transition } from './types'
import styles from './Phase3.module.scss'

const SVG = 'http://www.w3.org/2000/svg'
let ids = 0

/** The shape starts this wide, as a share of the stage's shorter side. */
const START = 0.22
/** It ends this wide, as a multiple of the distance to the farthest corner. */
const END = 2.4
/** The disc that finishes the reveal (the moon alone never covers its own hollow) starts here. */
const DISC_FROM = 0.7

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG, tag)
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value))
  return el
}

/** The shape's scale at `p`: it grows by the same ratio every moment, from `from` to `to` (100-unit shapes). */
export function morphScale(p: number, from: number, to: number): number {
  return from * (to / from) ** Math.min(Math.max(p, 0), 1)
}

/**
 * The next scene shows through a heart that turns into a star, then a moon, while it grows from the clicked card (or
 * the centre) until a disc finishes the reveal; a glowing outline in the next scene's accent traces the shape. The
 * morph rewrites the clip path's `d` each frame from the shapes' numbers (svgShapes.ts), on the effect's own clock.
 */
export const svgMorph: Transition = async (ctx) => {
  const reduced = reducedCrossfade(ctx)
  if (reduced) return reduced
  const box = ctx.container.getBoundingClientRect()
  const { width, height } = box
  const { x, y } = centreOf(box, ctx.origin)
  const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y))
  const small = Math.max(1, Math.min(width, height)) * START / 100
  const large = Math.max(small, (reach * END) / 100)
  const id = `fx-morph-${++ids}`
  const t = timeline(ctx)

  const defs = svgEl('svg', { class: styles.morphDefs!, width: 0, height: 0 })
  const clip = svgEl('clipPath', { id, clipPathUnits: 'userSpaceOnUse' })
  const shape = svgEl('path', {})
  const disc = svgEl('circle', { class: styles.morphDisc!, cx: x, cy: y, r: Math.ceil(reach) })
  clip.append(shape, disc)
  defs.appendChild(clip)
  t.adopt(defs)

  const outline = svgEl('svg', { class: styles.morphLine!, width, height })
  const line = svgEl('path', {})
  outline.appendChild(line)
  paintFx(outline, ctx.to)
  t.adopt(outline)

  const draw = (p: number) => {
    const d = shapeAt(p)
    const place = `translate(${x} ${y}) scale(${morphScale(p, small, large)})`
    for (const path of [shape, line]) {
      path.setAttribute('d', d)
      path.setAttribute('transform', place)
    }
  }
  draw(0)

  const clipPath = `url(#${id})`
  const driver = t.play(ctx.to, [{ clipPath }, { clipPath }])
  t.play(disc, [{ transform: 'scale(0)' }, { transform: 'scale(0)', offset: DISC_FROM }, { transform: 'scale(1)' }])
  t.play(outline, [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }])
  // the dimming filter is the one costly part: phones and low-end devices go without it
  if (!lightEffects()) t.play(ctx.from, [{ filter: 'brightness(1)' }, { filter: 'brightness(0.6)' }])
  eachFrame(driver, draw)
  await t.settle()
}
