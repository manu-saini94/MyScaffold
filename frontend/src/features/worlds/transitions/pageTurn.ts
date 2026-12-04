import { reducedCrossfade } from './crossfade'
import { lightEffects, timeline } from './play'
import type { Transition } from './types'
import styles from './Phase3.module.scss'

/** The eye's distance from the page, as a multiple of the stage's width (a smaller one bends the turn harder). */
const EYE = 2.2

/** A face's turn: `perspective()` first, so the page keeps its depth at every angle. */
export const turn = (eye: number, deg: number) => `perspective(${Math.round(eye)}px) rotateY(${deg}deg)`

/** Draws each canvas of `source` into its twin in `copy` (cloneNode copies a canvas's size, never its pixels). */
function copyCanvases(source: HTMLElement, copy: HTMLElement): void {
  const twins = copy.querySelectorAll('canvas')
  source.querySelectorAll('canvas').forEach((canvas, i) => {
    const twin = twins[i]
    if (!twin || !canvas.width || !canvas.height) return
    try {
      twin.getContext('2d')?.drawImage(canvas, 0, 0)
    } catch {
      // a canvas that cannot be read stays blank on the page: it is decoration, and the turn lasts a moment
    }
  })
}

/**
 * A still copy of a scene layer for a face of the page: no ids (they stay unique), no stage marker, scrolled where
 * the scene is. The face holding it is inert and hidden from assistive tech.
 */
export function copyOf(layer: HTMLElement): HTMLElement {
  const copy = layer.cloneNode(true) as HTMLElement
  for (const el of [copy, ...copy.querySelectorAll('[id]')]) el.removeAttribute('id')
  copy.removeAttribute('data-scene-layer')
  copy.className = styles.copy!
  copyCanvases(layer, copy)
  return copy
}

/**
 * The copy's theme scope replays the live scope's scripted animations (the stage's colour morph) at the same moment,
 * so the page's back changes colour in step with the scene beneath it. CSS loops are left out: the copy's own classes
 * already run them. Returns the mirrors, for the turn to cancel when it ends.
 */
function mirrorMorph(source: HTMLElement, copy: HTMLElement): Animation[] {
  const live = source.querySelector('[data-theme-scope]')
  const twin = copy.querySelector('[data-theme-scope]')
  if (!live || !twin || typeof live.getAnimations !== 'function' || typeof twin.animate !== 'function') return []
  const mirrors: Animation[] = []
  for (const a of live.getAnimations()) {
    const effect = a.effect as KeyframeEffect | null
    if (!effect || 'animationName' in a || 'transitionProperty' in a) continue
    const mirror = twin.animate(effect.getKeyframes(), effect.getTiming() as KeyframeAnimationOptions)
    mirror.currentTime = a.currentTime
    if (a.playState === 'paused') mirror.pause()
    mirrors.push(mirror)
  }
  return mirrors
}

/**
 * A page of a book turning over its spine down the middle of the stage. Its front is the current scene's right half
 * and its back the next scene's left half: it lifts toward the viewer, passes edge-on and lands on the left, while
 * the next scene's right half lies beneath it, shaded where the page still hangs over it. Both faces turn about the
 * spine with rotateY (backfaces hidden); a shading gradient travels across each. Transform and opacity only, no curl.
 */
export const pageTurn: Transition = async (ctx) => {
  const reduced = reducedCrossfade(ctx)
  if (reduced) return reduced
  const { width } = ctx.container.getBoundingClientRect()
  const eye = Math.max(600, width * EYE)
  const light = lightEffects()
  const t = timeline(ctx)

  // the next scene's right half lies beneath the page from the start (its left half lands with the page's back)
  t.play(ctx.to, [{ clipPath: 'inset(0 0 0 50%)' }, { clipPath: 'inset(0 0 0 50%)' }])
  if (!light) {
    const right = t.add('div', `${styles.cast} ${styles.castRight}`)
    const left = t.add('div', `${styles.cast} ${styles.castLeft}`)
    t.play(right, [{ opacity: 0.8, transform: 'scaleX(1)' }, { opacity: 0, transform: 'scaleX(0.25)', offset: 0.5 }, { opacity: 0 }])
    t.play(left, [{ opacity: 0 }, { opacity: 0, transform: 'scaleX(0.25)', offset: 0.5 }, { opacity: 0.8, transform: 'scaleX(1)', offset: 0.9 }, { opacity: 0, transform: 'scaleX(1)' }])
  }

  const mirrored: Animation[] = []
  const face = (source: HTMLElement, side: string) => {
    const el = t.add('div', `${styles.face} ${side}`)
    el.setAttribute('inert', '')
    const copy = el.appendChild(copyOf(source))
    copy.scrollTop = source.scrollTop
    mirrored.push(...mirrorMorph(source, copy))
    if (!light) {
      const sheen = document.createElement('div')
      sheen.className = styles.sheen!
      el.appendChild(sheen)
      return { el, sheen }
    }
    return { el, sheen: null }
  }
  try {
    const front = face(ctx.from, styles.front!)
    const back = face(ctx.to, styles.back!)

    // the two faces are one sheet: the back is the front turned half a circle further, so they never part
    t.play(front.el, [{ transform: turn(eye, 0) }, { transform: turn(eye, -180) }])
    t.play(back.el, [{ transform: turn(eye, 180) }, { transform: turn(eye, 0) }])
    if (front.sheen) t.play(front.sheen, [{ opacity: 0, transform: 'translateX(0%)' }, { opacity: 0.9, transform: 'translateX(-20%)', offset: 0.5 }, { opacity: 0.9, transform: 'translateX(-20%)' }])
    if (back.sheen) t.play(back.sheen, [{ opacity: 0.9, transform: 'translateX(20%)' }, { opacity: 0.9, transform: 'translateX(20%)', offset: 0.5 }, { opacity: 0, transform: 'translateX(0%)' }])
    await t.settle()
  } finally {
    // the mirrors run outside the timeline: stop them with the turn, ended or aborted
    for (const mirror of mirrored) mirror.cancel()
  }
}
