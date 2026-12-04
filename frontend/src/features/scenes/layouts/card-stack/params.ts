import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `visible`: cards drawn in the deck at once. `swipe`: the top card can be dragged aside (buttons and keys always work). */
export const cardStackParams = layoutParams({
  visible: z.number().int().min(1).max(5).optional(),
  swipe: z.boolean().optional(),
})

export type CardStackParams = WithDefaults<z.infer<typeof cardStackParams>, typeof CARD_STACK_DEFAULTS>

export const CARD_STACK_DEFAULTS = {
  cardRadius: 16, shadow: 'soft', captionPosition: 'overlay', entranceAnimation: 'scale', visible: 3, swipe: true,
  aspectRatio: '4/5',
} satisfies z.infer<typeof cardStackParams>
