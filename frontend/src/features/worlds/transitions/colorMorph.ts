import { EASE_IN_OUT, play, type Played } from './play'
import type { TransitionEntry } from './types'

const MORPHED = ['bg', 'bg-2'] as const

/** Smooth in-out curve for the variable tween (matches EASE_IN_OUT closely enough for colour). */
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/** Calls `frame(progress 0..1)` every animation frame for `ms`, then once with 1. */
function tween(ms: number, frame: (p: number) => void): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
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

function fade(el: HTMLElement | null, from: number, to: number, ms: number, delay = 0): Played | null {
  return el ? play(el, [{ opacity: from }, { opacity: to }], { duration: ms, delay, easing: EASE_IN_OUT }) : null
}

/**
 * The world's colours flow into the next world's: the stage's own paint takes over from both layers' paints and its
 * --bg/--bg-2 variables are tweened from the old palette to the new one, while the ambient layers, washes and content
 * crossfade on top. Default for story chapters.
 */
export const colorMorph: TransitionEntry = {
  id: 'color-morph',
  label: 'Color-morph',
  duration: 1400,
  run: async ({ from, to, container, duration }) => {
    const ms = duration ?? colorMorph.duration
    const before = getComputedStyle(from)
    const after = getComputedStyle(to)
    const pairs = MORPHED.map((name) => [name, before.getPropertyValue(`--${name}`).trim(), after.getPropertyValue(`--${name}`).trim()] as const)
    const paint = (p: number) => {
      for (const [name, a, b] of pairs) if (a && b) container.style.setProperty(`--${name}`, mixColour(a, b, p))
    }
    paint(0)

    // both layers' own paints step aside for the whole morph; the stage paint underneath carries the colour
    const fromPaint = fade(part(from, 'paint'), 0, 0, ms)
    const toPaint = fade(part(to, 'paint'), 0, 0, ms)
    const out = ['wash', 'ambient', 'content'].map((name) => fade(part(from, name), 1, 0, ms * 0.6))
    const into = [
      toPaint,
      fade(part(to, 'wash'), 0, 1, ms * 0.8, ms * 0.2),
      fade(part(to, 'ambient'), 0, 1, ms * 0.8, ms * 0.2),
      fade(part(to, 'content'), 0, 1, ms * 0.55, ms * 0.45),
    ]
    const running = [fromPaint, ...out, ...into].filter((a): a is Played => !!a)
    await Promise.all([tween(ms, paint), ...running.map((a) => a.done)])
    paint(1)
    // `to` back to its resting style: its own paint shows the very colours the stage paint ended on
    for (const a of into) a?.cancel()
  },
}
