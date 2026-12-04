/**
 * Web Animations helpers shared by the effects. Without WAAPI (old browsers, jsdom) every animation is a no-op that
 * resolves at once, so a transition can never hang the stage. Every animation follows the effect's abort signal.
 */
import type { TransitionContext } from './types'

export interface Played {
  /** Resolves when the animation ends or is cancelled; never rejects. */
  done: Promise<void>
  /** Drops the animation's effect: the element returns to its resting style. */
  cancel: () => void
  /** Its eased progress now (0..1, the easing applied), or null when nothing runs (no WAAPI, cancelled). */
  progress: () => number | null
}

const NONE: Played = { done: Promise.resolve(), cancel: () => undefined, progress: () => null }

export function play(el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions, signal?: AbortSignal): Played {
  if (typeof el.animate !== 'function' || signal?.aborted) return NONE
  const animation = el.animate(keyframes, { fill: 'both', ...options })
  const cancel = () => animation.cancel()
  signal?.addEventListener('abort', cancel, { once: true })
  return {
    done: animation.finished.then(
      () => undefined,
      () => undefined, // cancelled (aborted, element removed, stage unmounted)
    ).finally(() => signal?.removeEventListener('abort', cancel)),
    cancel,
    progress: () => {
      const p = animation.effect?.getComputedTiming().progress
      return typeof p === 'number' ? p : null
    },
  }
}

/**
 * Calls `draw` every frame with the eased progress of `driver`, until it ends or is cancelled. Effects that draw on a
 * canvas or rewrite an SVG attribute follow one of their own WAAPI animations this way: they keep the effect's clock
 * and easing, stop on abort with it, freeze with it, and rest while the tab is hidden (no frames then).
 */
export function eachFrame(driver: Played, draw: (progress: number) => void): void {
  if (typeof requestAnimationFrame !== 'function') return
  let live = true
  void driver.done.then(() => {
    live = false
  })
  const step = () => {
    if (!live) return
    const p = driver.progress()
    if (p !== null) draw(p)
    requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

/**
 * One effect's animations on its own clock: every animation gets the context's easing and the abort signal, and
 * `settle` waits for all of them, then drops every one (so `to` is back at rest) and removes the elements added.
 */
export function timeline(ctx: TransitionContext) {
  const running: Played[] = []
  const added: Element[] = []
  return {
    /** `from` and `until` are fractions of the duration (whole ms, so the last animation ends exactly on time). */
    play(el: Element, keyframes: Keyframe[], from = 0, until = 1): Played {
      const start = Math.round(ctx.durationMs * from)
      const end = Math.round(ctx.durationMs * until)
      const played = play(el, keyframes, { duration: end - start, delay: start, easing: ctx.easing }, ctx.signal)
      running.push(played)
      return played
    },
    /** A decorative element over both layers, removed on settle. */
    add<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
      const el = document.createElement(tag)
      el.className = className
      el.setAttribute('aria-hidden', 'true')
      el.dataset.transitionFx = ''
      ctx.container.appendChild(el)
      added.push(el)
      return el
    },
    /** Same, for an element built elsewhere (an SVG). */
    adopt<E extends Element>(el: E): E {
      el.setAttribute('aria-hidden', 'true')
      el.setAttribute('data-transition-fx', '')
      ctx.container.appendChild(el)
      added.push(el)
      return el
    },
    async settle(): Promise<void> {
      try {
        await Promise.all(running.map((p) => p.done))
      } finally {
        for (const p of running) p.cancel()
        for (const el of added) el.remove()
      }
    },
  }
}

/** Easing for entrances: fast start, long soft landing. */
export const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)'
export const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)'

/** Reduced motion keeps transitions short: a quick fade, no travel. */
export const REDUCED_MS = 240

const cssVar = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim()

/** A `--scene-*` token of the chapter theme in `layer`; empty without a theme scope. */
function sceneToken(layer: HTMLElement, name: string): string {
  const scope = layer.querySelector('[data-theme-scope]')
  return scope ? cssVar(scope, `--scene-${name}`) : ''
}

/** The accent of the scene in `layer`: a journey world's, a chapter theme's, else the site's. */
export function accentOf(layer: HTMLElement): string {
  return cssVar(layer, '--journey-accent') || sceneToken(layer, 'accent') || cssVar(layer, '--accent') || 'currentColor'
}

/** The glow colour of the scene in `layer`, by the same rule. */
export function glowOf(layer: HTMLElement): string {
  return cssVar(layer, '--journey-glow') || sceneToken(layer, 'glow') || accentOf(layer)
}

/**
 * Gives an effect element the next scene's colours as `--fx-accent`, `--fx-glow` and, inside a chapter theme,
 * `--fx-bg`, `--fx-ink` and `--fx-shade` (its always-dark night tone). The stylesheet falls back to the site tokens.
 */
export function paintFx(el: HTMLElement | SVGElement, layer: HTMLElement): void {
  el.style.setProperty('--fx-accent', accentOf(layer))
  el.style.setProperty('--fx-glow', glowOf(layer))
  for (const [prop, token] of [['--fx-bg', 'bg'], ['--fx-ink', 'text'], ['--fx-shade', 'night']] as const) {
    const value = sceneToken(layer, token)
    if (value) el.style.setProperty(prop, value)
  }
}

/** The centre of the effect in container coordinates: the origin card's centre, else the container's. */
export function centreOf(container: DOMRect, origin?: TransitionContext['origin']): { x: number; y: number } {
  if (!origin) return { x: container.width / 2, y: container.height / 2 }
  return { x: origin.left + origin.width / 2 - container.left, y: origin.top + origin.height / 2 - container.top }
}

/**
 * True on a device that should skip the costlier effects (a full-screen blur): at most 4 cores, the data saver on,
 * or a touch-first (coarse) pointer, which on this site means a phone.
 */
export function lightEffects(): boolean {
  const nav = typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { connection?: { saveData?: boolean } })
  if (typeof nav?.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4) return true
  if (nav?.connection?.saveData) return true
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
}
