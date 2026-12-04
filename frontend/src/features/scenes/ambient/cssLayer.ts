import { useMemo, useRef } from 'react'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import { useActivity } from './activity'
import { deviceFactor, readDevice, shapeCount, type MotionLevel } from './budget'

/**
 * State shared by the CSS-driven bespoke layers: `data-paused` while the tab is hidden or the layer is off screen,
 * `data-still` under reduced motion or speed 0 (the stylesheet turns every animation off: a static frame), and the
 * speed as a rate that divides the designed durations.
 */
export function useCssLayer<T extends HTMLElement>(speed: number, motion: MotionLevel) {
  const ref = useRef<T>(null)
  const running = useActivity(ref)
  const reduced = useReducedMotion()
  const factor = useMemo(() => deviceFactor(readDevice(window.innerWidth), motion), [motion])
  const flags = {
    'data-paused': running ? undefined : '',
    'data-still': reduced || speed <= 0 ? '' : undefined,
  }
  return { ref, flags, rate: Math.max(0.05, speed), count: (base: number, max: number, density: number) => shapeCount(base, max, density, factor) }
}

/** A designed duration at `rate`, as a CSS time. */
export function seconds(base: number, rate: number): string {
  return `${(base / rate).toFixed(2)}s`
}

/** A stable pseudo-random 0..1 for shape `i` (render stays pure: no Math.random). */
export function jitter(i: number, salt = 1): number {
  const x = Math.sin((i + 1) * 12.9898 * salt) * 43758.5453
  return x - Math.floor(x)
}
