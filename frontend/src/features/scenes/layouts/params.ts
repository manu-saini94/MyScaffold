/**
 * Per-layout params schemas. Each is the shared `layoutParamsSchema` (the owner's typed keys plus the bounded map
 * rules, mirrored by the server) AND the layout's own typed keys, so a layout can rely on the types of its extras
 * while a custom layout still cannot smuggle in anything the server would refuse.
 */
import { z } from 'zod'
import { layoutParamsSchema } from './schema'

/** The shared rules and typed keys, plus `shape`: the keys only this layout reads. */
export function layoutParams<S extends z.ZodRawShape>(shape: S) {
  return layoutParamsSchema.and(z.looseObject(shape))
}

/** A layout's params once its defaults `D` are filled in: every key with a default is always present. */
export type WithDefaults<P, D> = P & { [K in keyof D & keyof P]-?: NonNullable<P[K]> }

export const flag = z.boolean().optional()
export const count = (min: number, max: number) => z.number().int().min(min).max(max).optional()

// The six layouts that predate the registry read none of their params yet; their schemas type the built-in extras.
export const polaroidScatterParams = layoutParams({ perPage: count(1, 24), tilt: z.number().min(0).max(45).optional() })
export const filmStripParams = layoutParams({ sprockets: flag })
export const galleryWallParams = layoutParams({ frames: flag })
export const envelopesParams = layoutParams({ seal: flag })
export const constellationParams = layoutParams({ lines: flag, twinkle: flag })
export const postcardsParams = layoutParams({ stamp: flag, matte: flag })

// Their defaults are their built-ins' params (builtinParams.test.ts pins the two together).
export const POLAROID_SCATTER_DEFAULTS = {
  shadow: 'soft', captionPosition: 'below', captionStyle: 'static', hoverEffect: 'tilt', entranceAnimation: 'scale',
  perPage: 6, tilt: 8,
}
export const FILM_STRIP_DEFAULTS = {
  aspectRatio: '3/2', gap: 8, captionPosition: 'below', captionStyle: 'typewriter', entranceAnimation: 'fade',
  sprockets: true,
}
export const GALLERY_WALL_DEFAULTS = {
  gap: 24, shadow: 'soft', captionPosition: 'below', hoverEffect: 'lift', entranceAnimation: 'rise', frames: true,
}
export const ENVELOPES_DEFAULTS = {
  columns: 3, gap: 20, shadow: 'soft', captionPosition: 'below', entranceAnimation: 'stagger', seal: true,
}
export const CONSTELLATION_DEFAULTS = {
  shadow: 'glow', captionPosition: 'overlay', captionStyle: 'fade', entranceAnimation: 'fade', lines: true, twinkle: true,
}
export const POSTCARDS_DEFAULTS = {
  gap: 24, shadow: 'soft', captionPosition: 'side', captionStyle: 'static', hoverEffect: 'tilt', entranceAnimation: 'rise',
  stamp: true, matte: true,
}
