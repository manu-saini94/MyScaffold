import type { z } from 'zod'
import { count, layoutParams, type WithDefaults } from '../params'

/** `petals`: the most photos around each flower's centre. */
export const flowerBloomParams = layoutParams({ petals: count(3, 6) })

export type FlowerBloomParams = WithDefaults<z.infer<typeof flowerBloomParams>, typeof FLOWER_BLOOM_DEFAULTS>

export const FLOWER_BLOOM_DEFAULTS = {
  cardRadius: 10, shadow: 'soft', captionPosition: 'hidden', hoverEffect: 'lift', entranceAnimation: 'scale', petals: 6,
} satisfies z.infer<typeof flowerBloomParams>
