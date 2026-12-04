import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/**
 * `pattern`: feature-first gives the hero photo (the first favourite, else the first) a 2x2 tile and mixes tall and
 * wide tiles after it; mosaic mixes them without a hero. `columns`: tiles across a wide screen.
 */
export const bentoParams = layoutParams({ pattern: z.enum(['feature-first', 'mosaic']).optional() })

export type BentoParams = WithDefaults<z.infer<typeof bentoParams>, typeof BENTO_DEFAULTS>

export const BENTO_DEFAULTS = {
  gap: 12, cardRadius: 18, captionPosition: 'overlay', hoverEffect: 'zoom', entranceAnimation: 'stagger', pattern: 'feature-first',
  columns: 4,
} satisfies z.infer<typeof bentoParams>
