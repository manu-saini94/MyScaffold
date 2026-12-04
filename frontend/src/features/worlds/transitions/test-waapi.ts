// Test-only: a stand-in for the Web Animations API in jsdom (which has none). Never imported by app code.

export interface FakeAnimation {
  el: Element
  keyframes: Keyframe[]
  options: KeyframeAnimationOptions
  state: 'running' | 'finished' | 'cancelled'
  /** What `effect.getComputedTiming().progress` reports (the eased progress); null until a test sets it. */
  progress: number | null
  /** Set by the code under test, as on a real Animation. */
  currentTime: number | null
  /** True once `pause()` was called. */
  paused: boolean
  pause: () => void
  effect: { getComputedTiming: () => { progress: number | null } }
  finish: () => void
  cancel: () => void
  finished: Promise<FakeAnimation>
}

export interface FakeWaapi {
  animations: FakeAnimation[]
  /** Every running animation finishes now. */
  finishAll: () => void
  restore: () => void
}

/**
 * Installs `Element.prototype.animate`. `auto`: every animation finishes on the next microtask. `manual`: it runs until
 * `finish()`, `finishAll()` or `cancel()`. A cancelled animation's `finished` rejects with an AbortError, as in browsers.
 */
export function installFakeWaapi(mode: 'auto' | 'manual' = 'auto'): FakeWaapi {
  const animations: FakeAnimation[] = []
  const proto = Element.prototype as unknown as { animate?: unknown }
  const before = proto.animate
  proto.animate = function animate(this: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) {
    let resolve!: (a: FakeAnimation) => void
    let reject!: (e: unknown) => void
    const finished = new Promise<FakeAnimation>((res, rej) => {
      resolve = res
      reject = rej
    })
    finished.catch(() => undefined)
    const animation: FakeAnimation = {
      el: this,
      keyframes,
      options,
      state: 'running',
      progress: null,
      currentTime: null,
      paused: false,
      pause: () => {
        animation.paused = true
      },
      effect: { getComputedTiming: () => ({ progress: animation.state === 'cancelled' ? null : animation.progress }) },
      finished,
      finish: () => {
        if (animation.state !== 'running') return
        animation.state = 'finished'
        resolve(animation)
      },
      cancel: () => {
        if (animation.state === 'cancelled') return
        const wasRunning = animation.state === 'running'
        animation.state = 'cancelled'
        if (wasRunning) reject(new DOMException('cancelled', 'AbortError'))
      },
    }
    animations.push(animation)
    if (mode === 'auto') queueMicrotask(animation.finish)
    return animation
  }
  return {
    animations,
    finishAll: () => {
      for (const a of animations) a.finish()
    },
    restore: () => {
      if (before === undefined) delete proto.animate
      else proto.animate = before
    },
  }
}

/** The end of an animation's timeline: delay plus duration. */
export const endOf = (a: FakeAnimation) => Number(a.options.delay ?? 0) + Number(a.options.duration ?? 0)
