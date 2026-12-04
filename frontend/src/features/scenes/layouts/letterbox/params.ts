import type { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** Letterbox reads the shared keys: `aspectRatio` is the picture's (between the bars), `autoplay` and `intervalMs` its pace. */
export const letterboxParams = layoutParams({})

export type LetterboxParams = WithDefaults<z.infer<typeof letterboxParams>, typeof LETTERBOX_DEFAULTS>

export const LETTERBOX_DEFAULTS = {
  aspectRatio: '21/9', captionPosition: 'below', captionStyle: 'typewriter', entranceAnimation: 'fade', autoplay: true, intervalMs: 6000,
} satisfies z.infer<typeof letterboxParams>
