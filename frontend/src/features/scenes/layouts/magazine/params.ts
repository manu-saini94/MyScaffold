import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `perSpread`: photos on a spread (a lead photo and the rest beside it). `dropCap`: the lead opens with a big initial. */
export const magazineParams = layoutParams({
  dropCap: z.boolean().optional(),
  perSpread: z.number().int().min(1).max(5).optional(),
})

export type MagazineParams = WithDefaults<z.infer<typeof magazineParams>, typeof MAGAZINE_DEFAULTS>

export const MAGAZINE_DEFAULTS = {
  columns: 2, gap: 24, captionPosition: 'below', captionStyle: 'static', entranceAnimation: 'fade', dropCap: true, perSpread: 3,
} satisfies z.infer<typeof magazineParams>
