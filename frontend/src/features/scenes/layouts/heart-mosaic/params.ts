import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `minPhotos`: below it the heart would be too sparse, and masonry is drawn instead. */
export const heartMosaicParams = layoutParams({ minPhotos: z.number().int().min(1).max(60).optional() })

export type HeartMosaicParams = WithDefaults<z.infer<typeof heartMosaicParams>, typeof HEART_MOSAIC_DEFAULTS>

export const HEART_MOSAIC_DEFAULTS = {
  gap: 4, cardRadius: 4, captionPosition: 'hidden', hoverEffect: 'zoom', entranceAnimation: 'stagger', minPhotos: 8,
} satisfies z.infer<typeof heartMosaicParams>
