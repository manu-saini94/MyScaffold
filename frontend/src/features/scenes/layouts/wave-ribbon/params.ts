import type { z } from 'zod'
import { flag, layoutParams, type WithDefaults } from '../params'

/** `ribbon`: draw the ribbon that runs from each photo to the next. */
export const waveRibbonParams = layoutParams({ ribbon: flag })

export type WaveRibbonParams = WithDefaults<z.infer<typeof waveRibbonParams>, typeof WAVE_RIBBON_DEFAULTS>

export const WAVE_RIBBON_DEFAULTS = {
  gap: 8, cardRadius: 14, shadow: 'soft', captionPosition: 'below', hoverEffect: 'tilt', entranceAnimation: 'rise', ribbon: true,
} satisfies z.infer<typeof waveRibbonParams>
