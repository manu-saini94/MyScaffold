import { useState } from 'react'
import { useMatch } from 'react-router-dom'
import type { World } from '../../types/world'

export type Section = 'PHOTO' | 'VIDEO'

export interface ChapterSection {
  section: Section
  /** The chapters of that section, in order. */
  shown: readonly World[]
  /** True when there are both kinds, so there is a choice to show. */
  choice: boolean
  pick: (section: Section) => void
}

const kindOf = (world: World): Section => world.kind ?? 'PHOTO'

/**
 * Photo chapters or video chapters on the home. An open chapter picks its own section, so closing it (or arriving by
 * a link) returns to the orb it belongs to; otherwise the last choice stands, photos first.
 */
export function useChapterSection(worlds: readonly World[]): ChapterSection {
  const slug = useMatch('/world/:slug')?.params.slug
  const [picked, setPicked] = useState<Section>('PHOTO')
  const open = worlds.find((w) => w.slug === slug)
  // adjusting state while rendering: React re-runs this component before anything is painted
  if (open && kindOf(open) !== picked) setPicked(kindOf(open))

  const choice = worlds.some((w) => kindOf(w) === 'PHOTO') && worlds.some((w) => kindOf(w) === 'VIDEO')
  const section = choice ? picked : worlds[0] ? kindOf(worlds[0]) : 'PHOTO'
  const shown = choice ? worlds.filter((w) => kindOf(w) === section) : worlds
  return { section, shown, choice, pick: setPicked }
}
