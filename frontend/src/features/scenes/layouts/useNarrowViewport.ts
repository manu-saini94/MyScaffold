import { useSyncExternalStore } from 'react'

/** Where a layout's mobile fallback takes over: a touch-first pointer, or a phone-wide viewport. */
export const NARROW_QUERY = '(pointer: coarse), (max-width: 600px)'

/** A phone-wide viewport only: for sizing inside a layout, where a wide touch screen (a tablet) is not a phone. */
export const PHONE_WIDTH_QUERY = '(max-width: 600px)'

const matches = (query: string) => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches

type Subscribe = (cb: () => void) => () => void

/** One subscribe function per query, made once: a new one each render would make React resubscribe every render. */
const SUBSCRIBERS = new Map<string, Subscribe>()

function subscriberFor(query: string): Subscribe {
  let subscribe = SUBSCRIBERS.get(query)
  if (!subscribe) {
    subscribe = (cb) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', cb)
      return () => mq.removeEventListener('change', cb)
    }
    SUBSCRIBERS.set(query, subscribe)
  }
  return subscribe
}

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(subscriberFor(query), () => matches(query), () => false)
}

export function isNarrowViewport(): boolean {
  return matches(NARROW_QUERY)
}

export function useNarrowViewport(): boolean {
  return useMediaQuery(NARROW_QUERY)
}

export function usePhoneWidth(): boolean {
  return useMediaQuery(PHONE_WIDTH_QUERY)
}
