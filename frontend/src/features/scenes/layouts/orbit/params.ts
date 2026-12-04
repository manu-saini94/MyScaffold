import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `rings`: one or two orbits around the centre. `speed`: turns a minute (0 holds them still). */
export const orbitParams = layoutParams({
  rings: z.number().int().min(1).max(2).optional(),
  speed: z.number().min(0).max(2).optional(),
})

export type OrbitParams = WithDefaults<z.infer<typeof orbitParams>, typeof ORBIT_DEFAULTS>

export const ORBIT_DEFAULTS = {
  cardRadius: 50, shadow: 'glow', captionPosition: 'hidden', hoverEffect: 'zoom', entranceAnimation: 'scale', rings: 2, speed: 0.5,
} satisfies z.infer<typeof orbitParams>
