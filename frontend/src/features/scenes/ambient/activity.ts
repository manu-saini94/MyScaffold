import { useEffect, useState, type RefObject } from 'react'

/**
 * Calls `onChange(running)` whenever `el` starts or stops being worth animating: the tab is visible AND the element
 * is on screen (IntersectionObserver; without one, on screen is assumed). Calls it once at the start. Returns a stop.
 */
export function watchActivity(el: Element, onChange: (running: boolean) => void): () => void {
  let onScreen = true
  let last: boolean | null = null
  const report = () => {
    const running = onScreen && !document.hidden
    if (running === last) return
    last = running
    onChange(running)
  }
  document.addEventListener('visibilitychange', report)
  let observer: IntersectionObserver | null = null
  if (typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1]?.isIntersecting ?? onScreen
      report()
    })
    observer.observe(el)
  }
  report()
  return () => {
    document.removeEventListener('visibilitychange', report)
    observer?.disconnect()
  }
}

/** React face of watchActivity for CSS layers: false while hidden or off screen (their animations pause). */
export function useActivity(ref: RefObject<Element | null>): boolean {
  const [running, setRunning] = useState(true)
  useEffect(() => {
    const el = ref.current
    return el ? watchActivity(el, setRunning) : undefined
  }, [ref])
  return running
}
