import type { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** Hero spotlight reads the shared keys only; `gap` spaces the thumbnails. */
export const heroSpotlightParams = layoutParams({})

export type HeroSpotlightParams = WithDefaults<z.infer<typeof heroSpotlightParams>, typeof HERO_SPOTLIGHT_DEFAULTS>

export const HERO_SPOTLIGHT_DEFAULTS = {
  gap: 10, cardRadius: 14, shadow: 'soft', captionPosition: 'below', hoverEffect: 'lift', entranceAnimation: 'fade',
} satisfies z.infer<typeof heroSpotlightParams>
