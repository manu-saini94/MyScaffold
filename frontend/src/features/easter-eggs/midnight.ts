import { getThemeLayers, MIDNIGHT_KEY, setMidnight as setMidnightLayer } from '../../themes/layers'

/**
 * The hidden "midnight" look (Konami code): the hidden 'midnight' palette (themes/palettes.ts) shown over whichever
 * palette the viewer chose, carried by <html data-palette="midnight">. Persisted on its own key, so turning it off
 * returns to the chosen palette. The pre-paint script restores it before the first frame.
 */
export { MIDNIGHT_KEY }

export function isMidnight(): boolean {
  return getThemeLayers().midnight
}

/** Turns midnight on or off and remembers the choice. Safe if storage is blocked. */
export function setMidnight(on: boolean): void {
  setMidnightLayer(on)
}

export function toggleMidnight(): boolean {
  const next = !isMidnight()
  setMidnight(next)
  return next
}

/** Re-applies a stored midnight choice (on app start). */
export function restoreMidnight(): void {
  try {
    if (localStorage.getItem(MIDNIGHT_KEY) === 'true' && !isMidnight()) setMidnightLayer(true)
  } catch {
    /* nothing stored we can read */
  }
}
