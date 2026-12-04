import { useEffect, useMemo, useRef } from 'react'
import type { Hold } from '../ambient/canvasRun'

/**
 * Holds a wallpaper still only while `paused` (the old chapter of a running transition). Scrolling does NOT hold it:
 * the wallpaper stays live whether the page moves or not. Returns `held` for the CSS and a Hold for the canvas engine
 * (it stops the loop without re-seeding the particles).
 */
export function useWallpaperHold(paused: boolean): { held: boolean; hold: Hold } {
  const held = paused
  const heldRef = useRef(held)
  const listeners = useRef(new Set<() => void>())

  useEffect(() => {
    heldRef.current = held
    for (const notify of listeners.current) notify()
  }, [held])

  const hold = useMemo<Hold>(
    () => ({
      held: () => heldRef.current,
      subscribe: (onChange) => {
        listeners.current.add(onChange)
        return () => void listeners.current.delete(onChange)
      },
    }),
    [],
  )
  return { held, hold }
}
