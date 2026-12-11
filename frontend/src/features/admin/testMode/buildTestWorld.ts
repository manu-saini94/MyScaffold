import type { Moment, OpenWorldDetail } from '../../../types/api'
import type { LayoutDefinition } from '../../scenes/layouts/schema'
import { sampleMoments, type SamplePhoto } from '../../scenes/preview/sampleChapter'
import type { ThemeDefinition } from '../../scenes/theme/schema'
import type { AdminLayout, AdminMoment, AdminTheme } from '../types'
import { particlesChoice, type WorldDraft } from '../worldForm'

/** A theme or layout as the chapter carries it: its identity, and the definition on trial (saved or not). */
export interface TestScene<D> {
  id: string
  name: string
  definition: D
}

export interface TestWorldInput {
  /** The chapter's settings: the form's draft for the chapter being edited, a saved chapter's own otherwise. */
  draft: WorldDraft
  moments: readonly Moment[]
  theme: TestScene<ThemeDefinition> | null
  layout: TestScene<LayoutDefinition> | null
}

/** What the test changes: a theme or layout on trial (shown on every chapter), or the chapter being edited. */
export interface TestOverrides {
  theme?: TestScene<ThemeDefinition>
  layout?: TestScene<LayoutDefinition>
  /** `worldId` is unset for a chapter not created yet. */
  chapter?: { worldId?: string; draft: WorldDraft }
}

const sceneOf = <D>(found: { id: string; name: string; definition: D } | undefined): TestScene<D> | null =>
  found ? { id: found.id, name: found.name, definition: found.definition } : null

/** The theme and layout a chapter wears in the test: the ones on trial, else the ones its settings name. */
export function pickScenes(
  draft: WorldDraft,
  themes: readonly AdminTheme[],
  layouts: readonly AdminLayout[],
  overrides: TestOverrides,
): { theme: TestScene<ThemeDefinition> | null; layout: TestScene<LayoutDefinition> | null } {
  return {
    theme: overrides.theme ?? sceneOf(draft.themeId ? themes.find((t) => t.id === draft.themeId) : undefined),
    layout: overrides.layout ?? sceneOf(draft.layoutId ? layouts.find((l) => l.id === draft.layoutId) : undefined),
  }
}

const ACCENT = /^#[0-9a-fA-F]{6}$/
const orNull = (value: string): string | null => (value.trim() === '' ? null : value.trim())

/** A saved chapter's moments in the viewer's shape (the admin API is the only source: the chapter may be unpublished). */
export function momentsOfAdmin(moments: readonly AdminMoment[]): Moment[] {
  return moments.map((m) => ({
    id: m.id,
    sortOrder: m.sortOrder,
    caption: m.caption,
    note: m.note,
    happenedOn: m.happenedOn,
    place: m.place,
    favourite: m.favourite,
    media: { mediaId: m.mediaId, mimeType: m.mimeType, width: m.width, height: m.height, lqip: m.lqip, dominantColor: m.dominantColor, takenAt: m.takenAt },
    lat: m.lat ?? null,
    lng: m.lng ?? null,
  }))
}

/** Photos to show when a chapter has none yet: the library's, with placeholder captions. */
export const momentsOfPhotos = (photos: readonly SamplePhoto[]): Moment[] => sampleMoments(photos)

/**
 * The open chapter the viewer's own components draw (OpenWorld, the layouts), made from a draft. It is always open (a
 * lock is not tested), silent (no music), has no letters and leads nowhere (no next chapter): a test never reaches
 * the server's viewer endpoints, so an unpublished chapter shows as freely as a published one.
 */
export function buildTestWorld({ draft, moments, theme, layout }: TestWorldInput): OpenWorldDetail {
  return {
    slug: draft.slug.trim() || 'test-chapter',
    title: draft.title.trim() || 'Untitled chapter',
    subtitle: orNull(draft.subtitle),
    tagline: orNull(draft.tagline),
    layout: draft.layout,
    themeAccent: ACCENT.test(draft.themeAccent) ? draft.themeAccent : null,
    locked: false,
    introText: orNull(draft.introText),
    outroText: orNull(draft.outroText),
    musicUrl: null,
    nextSlug: null,
    serverTime: new Date().toISOString(),
    moments: [...moments],
    letters: [],
    sceneTheme: theme,
    sceneLayout: layout,
    transitionIn: draft.transitionIn || null,
    transitionMs: draft.transitionMs.trim() === '' ? null : Number(draft.transitionMs),
    transitionEasing: draft.transitionEasing || null,
    wallpaper: draft.wallpaper || null,
    frame: draft.frame || null,
    videoParticles: particlesChoice(draft.videoParticles),
  }
}
