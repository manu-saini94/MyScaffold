import { useEffect, useState, type RefObject } from 'react'

/**
 * A cap on how many live previews (a theme scope with its ambient canvas, overlays and a layout) render at once. A
 * card asks for a slot while it is on screen and gives it back when it leaves; past the cap it waits its turn, in
 * order, and shows its still swatch meanwhile.
 */
export interface SlotPool {
  /** Asks for a slot; `onGrant` runs once one is free (maybe at once). Returns the release (or the cancel). */
  request: (onGrant: () => void) => () => void
  live: () => number
}

export function createSlotPool(cap: number): SlotPool {
  let live = 0
  const waiting: { grant: () => void }[] = []
  const next = () => {
    while (live < cap && waiting.length > 0) {
      live++
      waiting.shift()!.grant()
    }
  }
  return {
    request(onGrant) {
      let state: 'waiting' | 'live' | 'done' = 'waiting'
      const entry = {
        grant: () => {
          state = 'live'
          onGrant()
        },
      }
      waiting.push(entry)
      next()
      return () => {
        if (state === 'live') live--
        else if (state === 'waiting') waiting.splice(waiting.indexOf(entry), 1)
        state = 'done'
        next()
      }
    },
    live: () => live,
  }
}

/** How far beyond its scroll box a card still builds its sample: one box height above and below. */
export const NEAR_MARGIN = '100% 0px'

/**
 * The nearest ancestor that scrolls vertically, whose box clips `el`; null when the page itself scrolls. Its overflow-y
 * must allow scrolling AND its content must be taller than it: a row that scrolls only sideways computes overflow-y
 * `auto` as well (CSS turns `visible` into `auto` when the other axis scrolls), and is not the box to watch.
 */
export function scrollRoot(el: Element): Element | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p)
    if ((overflowY === 'auto' || overflowY === 'scroll') && p.scrollHeight > p.clientHeight) return p
  }
  return null
}

/**
 * True while `ref` is within a screen of its scroll box (an IntersectionObserver rooted there, NEAR_MARGIN). A long
 * grid builds only the samples near the view, so its page stays a few hundred elements whatever its length; a card far
 * away keeps its sized, empty frames. Without an observer (old browsers, tests) every card counts as near.
 */
export function useNearScreen(ref: RefObject<Element | null>): boolean {
  const [near, setNear] = useState(typeof IntersectionObserver !== 'function')

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver !== 'function') return
    const observer = new IntersectionObserver((entries) => setNear(entries[entries.length - 1]?.isIntersecting ?? false), {
      root: scrollRoot(el),
      rootMargin: NEAR_MARGIN,
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])

  return near
}

/** Live thumbnails across the admin's grids (one per card; its light and dark halves share it): a wide row of cards, few enough for a phone's GPU. */
export const LIVE_THUMB_CAP = 8
const sharedPool = createSlotPool(LIVE_THUMB_CAP)

/**
 * True while `ref` is on screen (IntersectionObserver, with a margin so a card warms up just before it scrolls in)
 * AND holds a slot of `pool`. Off screen it gives the slot back, so its ambient stops. Without an observer (old
 * browsers, tests) every card counts as on screen.
 */
export function useLiveSlot(ref: RefObject<Element | null>, pool: SlotPool = sharedPool): boolean {
  const [onScreen, setOnScreen] = useState(typeof IntersectionObserver !== 'function')
  const [live, setLive] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver !== 'function') return
    const observer = new IntersectionObserver((entries) => setOnScreen(entries[entries.length - 1]?.isIntersecting ?? false), {
      rootMargin: '120px',
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])

  useEffect(() => {
    if (!onScreen) return
    const release = pool.request(() => setLive(true))
    return () => {
      release()
      setLive(false)
    }
  }, [onScreen, pool])

  return live
}
