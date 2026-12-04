import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `groupBy`: one row per month or year of the moments' dates (in story order), or `none` for rows of `rowSize`. */
export const netflixRowsParams = layoutParams({
  peek: z.boolean().optional(),
  groupBy: z.enum(['month', 'year', 'none']).optional(),
  rowSize: z.number().int().min(2).max(24).optional(),
})

export type NetflixRowsParams = WithDefaults<z.infer<typeof netflixRowsParams>, typeof NETFLIX_ROWS_DEFAULTS>

export const NETFLIX_ROWS_DEFAULTS = {
  cardRadius: 12, gap: 12, aspectRatio: '2/3', captionPosition: 'below', hoverEffect: 'zoom', entranceAnimation: 'stagger',
  peek: true, groupBy: 'month', rowSize: 8,
} satisfies z.infer<typeof netflixRowsParams>
