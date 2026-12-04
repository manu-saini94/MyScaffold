import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/**
 * `pathLine`: draw the journey between the stops. `zoom` is kept for the built-in's shape: the map always fits its
 * stops (there are no tiles to zoom), so it is not read.
 */
export const mapJourneyParams = layoutParams({
  zoom: z.number().min(1).max(20).optional(),
  pathLine: z.boolean().optional(),
})

export type MapJourneyParams = WithDefaults<z.infer<typeof mapJourneyParams>, typeof MAP_JOURNEY_DEFAULTS>

export const MAP_JOURNEY_DEFAULTS = {
  captionPosition: 'side', entranceAnimation: 'fade', zoom: 4, pathLine: true,
} satisfies z.infer<typeof mapJourneyParams>
