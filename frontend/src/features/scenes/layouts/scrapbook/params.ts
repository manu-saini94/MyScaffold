import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `tape`: washi tape on the prints. `tilt`: the most a print leans, in degrees. `doodles`: hand-drawn hearts and stars. */
export const scrapbookParams = layoutParams({
  tape: z.boolean().optional(),
  tilt: z.number().min(0).max(15).optional(),
  doodles: z.boolean().optional(),
})

export type ScrapbookParams = WithDefaults<z.infer<typeof scrapbookParams>, typeof SCRAPBOOK_DEFAULTS>

export const SCRAPBOOK_DEFAULTS = {
  shadow: 'soft', captionPosition: 'below', captionStyle: 'static', hoverEffect: 'tilt', entranceAnimation: 'stagger', tape: true, tilt: 6,
  doodles: true,
} satisfies z.infer<typeof scrapbookParams>
