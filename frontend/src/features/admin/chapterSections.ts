import type { WorldDraft } from './worldForm'

/** The chapter editor's sections, in tab order. */
export const SECTIONS = [
  { id: 'basics', label: 'Basics' },
  { id: 'look', label: 'Look' },
  { id: 'story', label: 'Story and music' },
  { id: 'photos', label: 'Photos' },
  { id: 'publish', label: 'Publish' },
] as const

export type SectionId = (typeof SECTIONS)[number]['id']

const FIELD_SECTION: Record<Exclude<keyof WorldDraft, 'unlockAtSource'>, SectionId> = {
  title: 'basics',
  slug: 'basics',
  subtitle: 'basics',
  tagline: 'basics',
  layout: 'look',
  themeId: 'look',
  layoutId: 'look',
  transitionIn: 'look',
  transitionMs: 'look',
  transitionEasing: 'look',
  wallpaper: 'look',
  frame: 'look',
  videoParticles: 'look',
  themeAccent: 'look',
  introText: 'story',
  outroText: 'story',
  musicUrl: 'story',
  coverMediaId: 'photos',
  unlockAt: 'publish',
  published: 'publish',
}

const isDraftField = (field: string): field is keyof typeof FIELD_SECTION => Object.hasOwn(FIELD_SECTION, field)

/** The section that shows a field's error, or null for a field the editor has no place for. */
export function sectionOfField(field: string): SectionId | null {
  if (field.startsWith('moments')) return 'photos'
  return isDraftField(field) ? FIELD_SECTION[field] : null
}

export function errorCounts(errors: Record<string, string>): Record<SectionId, number> {
  const found = Object.keys(errors).map(sectionOfField)
  return Object.fromEntries(SECTIONS.map((s) => [s.id, found.filter((id) => id === s.id).length])) as Record<SectionId, number>
}

/** The first section in tab order that holds one of these errors. */
export function firstErrorSection(errors: Record<string, string>): SectionId | null {
  const counts = errorCounts(errors)
  return SECTIONS.find((s) => counts[s.id] > 0)?.id ?? null
}
