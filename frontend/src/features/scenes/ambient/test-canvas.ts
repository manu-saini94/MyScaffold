// Test-only canvas doubles for the ambient tests (jsdom has no canvas). Never imported by app code.
import { vi } from 'vitest'

/** A 2D context that accepts every call and property; `calls` counts each method by name. */
export function fakeContext() {
  const calls: Record<string, number> = {}
  const target: Record<string | symbol, unknown> = {}
  const ctx = new Proxy(target, {
    get(t, key) {
      if (key in t) return t[key]
      if (typeof key !== 'string') return undefined
      return () => {
        calls[key] = (calls[key] ?? 0) + 1
        return key.startsWith('create') ? { addColorStop: () => undefined } : undefined
      }
    },
    set(t, key, value) {
      t[key] = value
      return true
    },
  })
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls }
}

/** Makes every canvas hand out a fake context; returns the per-canvas contexts in creation order. */
export function stubCanvas() {
  const made: ReturnType<typeof fakeContext>[] = []
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
    const fake = fakeContext()
    made.push(fake)
    return fake.ctx as never
  })
  return made
}

/** A canvas inside a host of the given CSS size. */
export function sizedCanvas(width: number, height: number): HTMLCanvasElement {
  const host = document.createElement('div')
  Object.defineProperty(host, 'clientWidth', { value: width })
  Object.defineProperty(host, 'clientHeight', { value: height })
  const canvas = document.createElement('canvas')
  host.appendChild(canvas)
  document.body.appendChild(host)
  return canvas
}

/** IntersectionObserver stand-in: `fire(visible)` reports to every observer. */
export function stubIntersection() {
  const callbacks: IntersectionObserverCallback[] = []
  class FakeObserver {
    constructor(cb: IntersectionObserverCallback) {
      callbacks.push(cb)
    }
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal('IntersectionObserver', FakeObserver)
  return {
    fire(isIntersecting: boolean) {
      for (const cb of callbacks) cb([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver)
    },
  }
}

/** Sets document.hidden and dispatches visibilitychange. */
export function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
  document.dispatchEvent(new Event('visibilitychange'))
}
