import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `perLine`: photos on one string (a phone hangs two). `swing`: how far a photo sways, in degrees (0 hangs still). */
export const clotheslineParams = layoutParams({
  perLine: z.number().int().min(2).max(8).optional(),
  swing: z.number().min(0).max(8).optional(),
})

export type ClotheslineParams = WithDefaults<z.infer<typeof clotheslineParams>, typeof CLOTHESLINE_DEFAULTS>

export const CLOTHESLINE_DEFAULTS = {
  gap: 24, shadow: 'soft', captionPosition: 'below', captionStyle: 'static', hoverEffect: 'lift', entranceAnimation: 'fade',
  perLine: 4, swing: 3,
} satisfies z.infer<typeof clotheslineParams>
