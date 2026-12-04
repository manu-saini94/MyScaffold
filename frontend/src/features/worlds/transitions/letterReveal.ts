import { reducedCrossfade } from './crossfade'
import { EASE_IN_OUT, timeline } from './play'
import type { TransitionEntry } from './types'
import styles from './Transitions.module.scss'

const SVG = 'http://www.w3.org/2000/svg'
let ids = 0

/** A script glyph is about this wide, in ems, on average (the heading face, Alex Brush). */
export const GLYPH_EM = 0.55
/** The share of the container's width the title may take. */
const FIT = 0.92

/**
 * The title's font size: as large as fits one line within the container's width, at most half its height. A long
 * title gets smaller letters (down to 4px), never a line wider than the screen: they all grow later anyway.
 */
export function lettersSize(width: number, height: number, length: number): number {
  const fits = (width * FIT) / (Math.max(1, length) * GLYPH_EM)
  return Math.max(4, Math.floor(Math.min(height * 0.5, fits)))
}

/** How far the letters grow by the end: enough that a stroke spans the whole container. */
export function lettersGrowth(width: number, height: number, size: number): number {
  return Math.ceil((Math.max(width, height) / size) * 6)
}

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG, tag)
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value))
  return el
}

/**
 * The next scene shows through the letters of its title: the title, in the heading face, is the next scene's clip
 * path. The letters swell until the scene fills them, and a disc grows from the centre to finish the reveal, while
 * the current scene dims around them. Clip-path, transform and filter only; the SVG holding the clip is never painted.
 */
export const letterReveal: TransitionEntry = {
  id: 'letter-reveal',
  label: 'Letter reveal',
  duration: 1800,
  easing: EASE_IN_OUT,
  run: async (ctx) => {
    const reduced = reducedCrossfade(ctx)
    if (reduced) return reduced
    const { width, height } = ctx.container.getBoundingClientRect()
    const title = (ctx.title ?? '').trim()
    const size = lettersSize(width, height, [...title].length)
    const id = `fx-letters-${++ids}`
    const t = timeline(ctx)

    const defs = svgEl('svg', { class: styles.lettersDefs!, width: 0, height: 0 })
    const clip = svgEl('clipPath', { id, clipPathUnits: 'userSpaceOnUse' })
    const letters = svgEl('text', { class: styles.lettersText!, x: width / 2, y: height / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': size })
    letters.textContent = title
    const disc = svgEl('circle', { class: styles.lettersDisc!, cx: width / 2, cy: height / 2, r: Math.ceil(Math.hypot(width, height) / 2) })
    clip.append(letters, disc)
    defs.appendChild(clip)
    t.adopt(defs)

    const clipPath = `url(#${id})`
    t.play(ctx.to, [{ clipPath }, { clipPath }])
    t.play(letters, [{ transform: 'scale(1)' }, { transform: 'scale(1.2)', offset: 0.4 }, { transform: `scale(${lettersGrowth(width, height, size)})` }])
    t.play(disc, [{ transform: 'scale(0)' }, { transform: 'scale(0)', offset: 0.55 }, { transform: 'scale(1)' }])
    t.play(ctx.from, [{ filter: 'brightness(1)' }, { filter: 'brightness(0.55)' }])
    await t.settle()
  },
}
