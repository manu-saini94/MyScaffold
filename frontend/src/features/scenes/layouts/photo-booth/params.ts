import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `perStrip`: photos in one strip. `tilt`: the most a strip leans, in degrees. */
export const photoBoothParams = layoutParams({
  perStrip: z.number().int().min(2).max(6).optional(),
  tilt: z.number().min(0).max(10).optional(),
})

export type PhotoBoothParams = WithDefaults<z.infer<typeof photoBoothParams>, typeof PHOTO_BOOTH_DEFAULTS>

export const PHOTO_BOOTH_DEFAULTS = {
  gap: 32, shadow: 'soft', captionPosition: 'hidden', hoverEffect: 'lift', entranceAnimation: 'stagger', perStrip: 4, tilt: 3,
} satisfies z.infer<typeof photoBoothParams>
