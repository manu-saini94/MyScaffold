import type { z } from 'zod'
import { flag, layoutParams, type WithDefaults } from '../params'

/** `columns`: patches across a wide screen; `stitches`: the dashed seam inside each patch. */
export const mosaicQuiltParams = layoutParams({ stitches: flag })

export type MosaicQuiltParams = WithDefaults<z.infer<typeof mosaicQuiltParams>, typeof MOSAIC_QUILT_DEFAULTS>

export const MOSAIC_QUILT_DEFAULTS = {
  columns: 4, gap: 8, cardRadius: 8, captionPosition: 'overlay', hoverEffect: 'lift', entranceAnimation: 'stagger', stitches: true,
} satisfies z.infer<typeof mosaicQuiltParams>
