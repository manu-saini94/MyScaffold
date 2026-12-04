import { reducedCrossfade } from './crossfade'
import { EASE_IN_OUT, timeline } from './play'
import type { TransitionContext, TransitionEntry } from './types'

const MORPHED = ['bg', 'bg-2'] as const

/** Smooth in-out curve for the variable tween (matches EASE_IN_OUT closely enough for colour). */
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/** Calls `frame(progress 0..1)` every animation frame for `ms`, then once with 1; an abort jumps to the end. */
function tween(ms: number, frame: (p: number) => void, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now()
    const step = (now: number) => {
      const t = signal?.aborted ? 1 : Math.min(1, (now - start) / ms)
      frame(easeInOut(t))
      if (t < 1) requestAnimationFrame(step)
      else resolve()
    }
    requestAnimationFrame(step)
  })
}

/** `a` blended toward `b` by `p` (0..1), as a CSS colour the browser interpolates in OKLab. */
export function mixColour(a: string, b: string, p: number): string {
  if (p <= 0) return a
  if (p >= 1) return b
  return `color-mix(in oklab, ${a}, ${b} ${(p * 100).toFixed(1)}%)`
}

const part = (layer: HTMLElement, name: string) => layer.querySelector<HTMLElement>(`[data-part="${name}"]`)

/**
 * A journey world's colours flow into the next world's: the stage's own paint takes over from both layers' paints and
 * its --bg/--bg-2 variables are tweened from the old palette to the new one, while the ambient layers, washes and
 * content crossfade on top.
 */
async function journeyMorph(ctx: TransitionContext): Promise<void> {
  const { from, to, container } = ctx
  const before = getComputedStyle(from)
  const after = getComputedStyle(to)
  const pairs = MORPHED.map((name) => [name, before.getPropertyValue(`--${name}`).trim(), after.getPropertyValue(`--${name}`).trim()] as const)
  const paint = (p: number) => {
    for (const [name, a, b] of pairs) if (a && b) container.style.setProperty(`--${name}`, mixColour(a, b, p))
  }
  paint(0)

  const t = timeline(ctx)
  const fade = (el: HTMLElement | null, a: number, b: number, at: number, until = 1) => el && t.play(el, [{ opacity: a }, { opacity: b }], at, until)
  // both layers' own paints step aside for the whole morph; the stage paint underneath carries the colour
  fade(part(from, 'paint'), 0, 0, 0)
  fade(part(to, 'paint'), 0, 0, 0)
  for (const name of ['wash', 'ambient', 'content']) fade(part(from, name), 1, 0, 0, 0.6)
  fade(part(to, 'wash'), 0, 1, 0.2)
  fade(part(to, 'ambient'), 0, 1, 0.2)
  fade(part(to, 'content'), 0, 1, 0.45)
  await Promise.all([tween(ctx.durationMs, paint, ctx.signal), t.settle()])
  // `to` back to its resting style: its own paint shows the very colours the stage paint ended on
  paint(1)
}

/**
 * A chapter's colours flow into the next chapter's: the stage morphs the next chapter's theme scope from the old
 * palette to its own on this clock (ThemeEngine), so the next chapter only has to fade in over the first part; from
 * then on the colours keep travelling. Default for story chapters.
 */
async function chapterMorph(ctx: TransitionContext): Promise<void> {
  const t = timeline(ctx)
  t.play(ctx.to, [{ opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 1 }])
  t.play(ctx.from, [{ filter: 'saturate(1)' }, { filter: 'saturate(0.6)' }])
  await t.settle()
}

export const colorMorph: TransitionEntry = {
  id: 'color-morph',
  label: 'Color-morph',
  duration: 1400,
  easing: EASE_IN_OUT,
  run: (ctx) => reducedCrossfade(ctx) ?? (part(ctx.from, 'paint') ? journeyMorph(ctx) : chapterMorph(ctx)),
}
