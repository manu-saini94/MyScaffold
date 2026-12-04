/**
 * The ambient performance budget (target: 60 fps on a mid-range Android phone). Every layer asks here how many
 * particles or shapes to draw and at what pixel ratio: fewer on small screens, coarse pointers, few cores and motion
 * 'low', scaled by the theme's density.
 */
import type { MOTION_LEVELS } from '../theme/schema'

export type MotionLevel = (typeof MOTION_LEVELS)[number]

export interface Device {
  /** CSS px width of the layer. */
  width: number
  /** `(pointer: coarse)`: a phone or tablet. */
  coarse: boolean
  /** navigator.hardwareConcurrency, 0 when unknown. */
  cores: number
}

/** The theme's density 0..1 as a multiplier: 0.5 is the layer's designed count, 0 a quarter, 1 seven quarters. */
export function densityScale(density: number): number {
  return 0.25 + 1.5 * Math.min(1, Math.max(0, density))
}

/** 1 on a roomy desktop, lower for each constraint the device or the theme's motion level brings. */
export function deviceFactor(device: Device, motion: MotionLevel): number {
  let f = 1
  if (device.width < 640) f *= 0.6
  if (device.coarse) f *= 0.8
  if (device.cores > 0 && device.cores <= 4) f *= 0.7
  if (motion === 'low') f *= 0.6
  return f
}

export interface CountRequest {
  w: number
  h: number
  /** One particle per this many CSS px² at the designed density. */
  perPx: number
  min: number
  max: number
  density: number
  factor: number
}

/** Particles for a canvas: by area and density, the bounds shrunk by the device factor. */
export function particleCount({ w, h, perPx, min, max, density, factor }: CountRequest): number {
  const wanted = ((w * h) / perPx) * densityScale(density) * factor
  return Math.round(Math.min(max * factor, Math.max(min * factor, wanted)))
}

/** Shapes for a CSS layer (ribbons, clouds, isles): `base` at the designed density, within [1, max]. */
export function shapeCount(base: number, max: number, density: number, factor: number): number {
  return Math.max(1, Math.min(max, Math.round(base * densityScale(density) * factor)))
}

/** The canvas pixel-ratio cap: lower whenever the device or the theme asks for less. */
export function maxDpr(factor: number): number {
  return factor < 1 ? 1.25 : 1.75
}

/** The device as the browser reports it (the layer's own width). */
export function readDevice(width: number): Device {
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  return { width, coarse, cores: navigator.hardwareConcurrency || 0 }
}
