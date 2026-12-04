import type { NavigationType } from 'react-router-dom'
import type { OriginRect } from '../worlds/transitions/types'

/**
 * Where a chapter transition opens from: the clicked card a PUSH navigation carried in its history state
 * (NextChapter), when it is a plain finite rect. Back and forward (POP) replay an entry's old state, so they open
 * from the centre.
 */
export function navigationOrigin(type: `${NavigationType}`, state: unknown): OriginRect | undefined {
  if (type === 'POP') return undefined
  const origin = (state as { origin?: unknown } | null)?.origin as Record<string, unknown> | null | undefined
  if (!origin || typeof origin !== 'object') return undefined
  const { left, top, width, height } = origin
  return [left, top, width, height].every((n) => typeof n === 'number' && Number.isFinite(n))
    ? { left: left as number, top: top as number, width: width as number, height: height as number }
    : undefined
}
