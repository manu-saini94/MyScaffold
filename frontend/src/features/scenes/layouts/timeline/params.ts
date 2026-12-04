import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `groupBy`: a heading per month or year (in story order), or none. `side`: where the cards sit on a wide screen. */
export const timelineParams = layoutParams({
  groupBy: z.enum(['month', 'year', 'none']).optional(),
  side: z.enum(['alternate', 'left', 'right']).optional(),
})

export type TimelineParams = WithDefaults<z.infer<typeof timelineParams>, typeof TIMELINE_DEFAULTS>

export const TIMELINE_DEFAULTS = {
  gap: 32, cardRadius: 12, captionPosition: 'side', entranceAnimation: 'rise', groupBy: 'month', side: 'alternate',
} satisfies z.infer<typeof timelineParams>
