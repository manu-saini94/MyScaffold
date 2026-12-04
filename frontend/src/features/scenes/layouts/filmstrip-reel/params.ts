import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `sprockets`: the rows of holes along both edges. `frameNumbers`: the film's numbers beside each frame. */
export const filmstripReelParams = layoutParams({
  sprockets: z.boolean().optional(),
  frameNumbers: z.boolean().optional(),
})

export type FilmstripReelParams = WithDefaults<z.infer<typeof filmstripReelParams>, typeof FILMSTRIP_REEL_DEFAULTS>

export const FILMSTRIP_REEL_DEFAULTS = {
  aspectRatio: '3/2', gap: 14, cardRadius: 4, captionPosition: 'below', captionStyle: 'static', hoverEffect: 'zoom',
  entranceAnimation: 'fade', sprockets: true, frameNumbers: true,
} satisfies z.infer<typeof filmstripReelParams>
