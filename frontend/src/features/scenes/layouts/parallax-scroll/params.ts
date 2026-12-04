import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `depth`: how far the layers drift apart as they scroll by (0 is still, 1 the most). */
export const parallaxScrollParams = layoutParams({ depth: z.number().min(0).max(1).optional() })

export type ParallaxScrollParams = WithDefaults<z.infer<typeof parallaxScrollParams>, typeof PARALLAX_SCROLL_DEFAULTS>

export const PARALLAX_SCROLL_DEFAULTS = {
  gap: 48, captionPosition: 'side', entranceAnimation: 'rise', depth: 0.3,
} satisfies z.infer<typeof parallaxScrollParams>
