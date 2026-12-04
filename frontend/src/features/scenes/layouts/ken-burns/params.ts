import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `zoom`: how far the slow pan scales the photo at its closest (1 is no zoom). */
export const kenBurnsParams = layoutParams({ zoom: z.number().min(1).max(1.5).optional() })

export type KenBurnsParams = WithDefaults<z.infer<typeof kenBurnsParams>, typeof KEN_BURNS_DEFAULTS>

export const KEN_BURNS_DEFAULTS = {
  autoplay: true, intervalMs: 7000, captionPosition: 'overlay', captionStyle: 'fade', entranceAnimation: 'fade', zoom: 1.15,
} satisfies z.infer<typeof kenBurnsParams>
