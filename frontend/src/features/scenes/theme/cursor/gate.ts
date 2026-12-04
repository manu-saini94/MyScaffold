import { useSyncExternalStore } from 'react'
import type { CURSOR_IDS } from '../schema'

export type CursorId = (typeof CURSOR_IDS)[number]

const FINE = '(hover: hover) and (pointer: fine)'

/** A cursor effect shows only for a real effect, on a desktop mouse or trackpad, without reduced motion. */
export function cursorAllowed(kind: CursorId | null | undefined, finePointer: boolean, reducedMotion: boolean): boolean {
  return !!kind && kind !== 'none' && finePointer && !reducedMotion
}

function subscribe(cb: () => void) {
  if (typeof window.matchMedia !== 'function') return () => undefined
  const mq = window.matchMedia(FINE)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

/** Right now: a hovering, fine pointer (a desktop mouse or trackpad). */
export function finePointer(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(FINE).matches
}

/** True on a hovering, fine pointer (desktop); false on touch. */
export function useFinePointer(): boolean {
  return useSyncExternalStore(subscribe, finePointer, () => false)
}
