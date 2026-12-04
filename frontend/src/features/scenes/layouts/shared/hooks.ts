import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react'

/**
 * Roving tabindex over `count` photos: one Tab stop (the active photo), arrows move it. `focus(i)` makes `i` the stop
 * and focuses it; the browser scrolls it into view.
 */
export function useRoving(count: number) {
  const [active, setActive] = useState(0)
  const els = useRef<(HTMLElement | null)[]>([])
  const current = Math.min(active, Math.max(0, count - 1))
  const focus = useCallback((i: number) => {
    setActive(i)
    els.current[i]?.focus()
  }, [])
  const register = useCallback(
    (i: number) => (el: HTMLElement | null) => {
      els.current[i] = el
    },
    [],
  )
  return { active: current, setActive, focus, register, tabIndex: (i: number) => (i === current ? 0 : -1) }
}

/** Width of `ref` in px, tracked with a ResizeObserver; starts from the window width so the first paint is close. */
export function useElementWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 1024 : window.innerWidth))
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth)
    }
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return width
}

/** Whether `ref` is wider than its box (it scrolls sideways), kept up to date as it or its content resizes. */
export function useOverflowsX(ref: RefObject<HTMLElement | null>): boolean {
  const [overflows, setOverflows] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setOverflows(el.scrollWidth > el.clientWidth + 1)
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    for (const child of el.children) ro.observe(child)
    return () => ro.disconnect()
  }, [ref])
  return overflows
}
