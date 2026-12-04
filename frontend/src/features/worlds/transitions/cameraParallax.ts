import { reducedCrossfade } from './crossfade'
import { lightEffects, timeline } from './play'
import type { Transition } from './types'

/** Far planes travel this share of the camera's move; near ones (the content) all of it. */
export const FAR = 0.4
/** A scene's far planes: a chapter's backdrop (SceneScope), a journey world's paint, wash and ambient (WorldScene). */
const FAR_PARTS = ['backdrop', 'paint', 'wash', 'ambient']

/** The planes of `layer` named in `names` (its `data-part`s), in that order. */
export function planesOf(layer: HTMLElement, names: readonly string[]): HTMLElement[] {
  return names.flatMap((name) => {
    const el = layer.querySelector<HTMLElement>(`[data-part="${name}"]`)
    return el ? [el] : []
  })
}

const shift = (px: number) => (px ? `translateY(${Math.round(px)}px)` : 'none')

/**
 * A camera move down to the next scene: it rises from below and the current one leaves upward, each with its depth.
 * The content travels with the camera and the background lags behind (parallax), so the two scenes read as one long
 * scene seen through a moving lens. Transform only. Phones and low-end devices move each scene as a whole.
 */
export const cameraParallax: Transition = async (ctx) => {
  const reduced = reducedCrossfade(ctx)
  if (reduced) return reduced
  const { height } = ctx.container.getBoundingClientRect()
  const t = timeline(ctx)
  const move = (el: HTMLElement, from: number, to: number) => t.play(el, [{ transform: shift(from) }, { transform: shift(to) }])

  // the next scene rises in from just below; its background starts higher up, so it travels FAR of the move
  move(ctx.to, height, 0)
  const light = lightEffects()
  const toFar = light ? [] : planesOf(ctx.to, FAR_PARTS)
  for (const plane of toFar) move(plane, -(1 - FAR) * height, 0)

  // the current scene leaves upward: its content with the camera, its background lagging behind
  const fromNear = light ? [] : planesOf(ctx.from, ['content'])
  const fromFar = light ? [] : planesOf(ctx.from, FAR_PARTS)
  if (!fromNear.length) move(ctx.from, 0, -FAR * height)
  for (const plane of fromNear) move(plane, 0, -height)
  for (const plane of fromFar) move(plane, 0, -FAR * height)
  await t.settle()
}
