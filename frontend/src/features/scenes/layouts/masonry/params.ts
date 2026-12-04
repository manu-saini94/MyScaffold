import type { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** Masonry reads the shared keys only; `columns` is the most it shows on a wide screen. */
export const masonryParams = layoutParams({})

export type MasonryParams = WithDefaults<z.infer<typeof masonryParams>, typeof MASONRY_DEFAULTS>

export const MASONRY_DEFAULTS = {
  columns: 3, gap: 16, cardRadius: 10, shadow: 'soft', captionPosition: 'hidden', hoverEffect: 'lift', entranceAnimation: 'rise',
} satisfies z.infer<typeof masonryParams>
