import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `imageSide`: where the sticky photo sits on a wide screen. `ratio`: its share of the width. */
export const splitStoryParams = layoutParams({
  imageSide: z.enum(['left', 'right']).optional(),
  ratio: z.number().min(0.3).max(0.7).optional(),
})

export type SplitStoryParams = WithDefaults<z.infer<typeof splitStoryParams>, typeof SPLIT_STORY_DEFAULTS>

export const SPLIT_STORY_DEFAULTS = {
  captionPosition: 'side', captionStyle: 'typewriter', entranceAnimation: 'fade', imageSide: 'left', ratio: 0.55,
} satisfies z.infer<typeof splitStoryParams>
