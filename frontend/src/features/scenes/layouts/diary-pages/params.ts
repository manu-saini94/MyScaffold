import type { z } from 'zod'
import { count, flag, layoutParams, type WithDefaults } from '../params'

/** `perPage`: entries written on each page; `ruled`: the lines across the paper. */
export const diaryPagesParams = layoutParams({ perPage: count(1, 4), ruled: flag })

export type DiaryPagesParams = WithDefaults<z.infer<typeof diaryPagesParams>, typeof DIARY_PAGES_DEFAULTS>

export const DIARY_PAGES_DEFAULTS = {
  cardRadius: 4, shadow: 'soft', captionPosition: 'below', hoverEffect: 'none', entranceAnimation: 'rise', perPage: 2, ruled: true,
} satisfies z.infer<typeof diaryPagesParams>
