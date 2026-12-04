import { z } from 'zod'
import { layoutParams, type WithDefaults } from '../params'

/** `weekStart`: the first column of each month. */
export const calendarParams = layoutParams({
  weekStart: z.enum(['sunday', 'monday']).optional(),
})

export type CalendarParams = WithDefaults<z.infer<typeof calendarParams>, typeof CALENDAR_DEFAULTS>

export const CALENDAR_DEFAULTS = {
  gap: 6, cardRadius: 8, captionPosition: 'hidden', hoverEffect: 'zoom', entranceAnimation: 'fade', weekStart: 'sunday',
} satisfies z.infer<typeof calendarParams>
