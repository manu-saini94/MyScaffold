import type { z } from 'zod'
import { count, layoutParams, type WithDefaults } from '../params'

/** `rowHeight`: the height in px a row aims for; a full row is then stretched to the page's width. */
export const justifiedRowsParams = layoutParams({ rowHeight: count(120, 480) })

export type JustifiedRowsParams = WithDefaults<z.infer<typeof justifiedRowsParams>, typeof JUSTIFIED_ROWS_DEFAULTS>

export const JUSTIFIED_ROWS_DEFAULTS = {
  gap: 10, cardRadius: 6, shadow: 'soft', captionPosition: 'hidden', hoverEffect: 'lift', entranceAnimation: 'fade', rowHeight: 240,
} satisfies z.infer<typeof justifiedRowsParams>
