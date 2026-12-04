import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `angle`: how far the side covers turn away, in degrees. `depth`: how far back they sit, in px. */
export const coverflowParams = layoutParams({
  angle: z.number().min(0).max(80).optional(),
  depth: z.number().min(0).max(600).optional(),
})

export type CoverflowParams = WithDefaults<z.infer<typeof coverflowParams>, typeof COVERFLOW_DEFAULTS>

export const COVERFLOW_DEFAULTS = {
  aspectRatio: '4/5', cardRadius: 8, shadow: 'glow', captionPosition: 'below', entranceAnimation: 'scale', angle: 45, depth: 200,
} satisfies z.infer<typeof coverflowParams>
