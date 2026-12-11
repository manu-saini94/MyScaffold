import { useMemo } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import { useGetMomentsQuery, useListClipsQuery, useListWorldsQuery } from '../../services/adminApi'
import { clipMediaId } from '../../services/media'
import { useListLayoutsQuery, useListThemesQuery } from '../../services/scenesApi'
import { legacyLayoutFor, REGISTERED_LAYOUT_IDS } from '../scenes/layouts/registry'
import type { LayoutDefinition } from '../scenes/layouts/schema'
import { ScenePreview } from '../scenes/preview/ScenePreview'
import { photoOf, useSamplePhotos } from './samplePhotos'
import { particlesChoice, type WorldDraft } from './worldForm'

interface ChapterPreviewProps {
  /** The saved chapter whose photos to show; a new one previews with the library's newest photos. */
  worldId?: string
  draft: WorldDraft
}

/**
 * The chapter as it will look with the choices in the form (theme, scene layout or the legacy one, transition), in
 * light and dark, with "Play transition" running its entrance. Unsaved choices preview at once.
 */
export function ChapterPreview({ worldId, draft }: ChapterPreviewProps) {
  const { data: themes = [] } = useListThemesQuery()
  const { data: layouts = [] } = useListLayoutsQuery()
  const { data: moments } = useGetMomentsQuery(worldId ?? skipToken)
  const library = useSamplePhotos()
  const { data: worlds } = useListWorldsQuery()
  const video = worlds?.find((w) => w.id === worldId)?.kind === 'VIDEO'
  const { data: clips } = useListClipsQuery(video && worldId ? worldId : skipToken)
  const photos = useMemo(() => {
    // a video chapter previews with its own posters
    const posters = clips?.filter((c) => c.hasPoster) ?? []
    if (video && posters.length > 0) {
      return posters.map((c) => ({ mediaId: clipMediaId(c.id), width: c.width, height: c.height, lqip: null, dominantColor: null, takenAt: null, caption: c.caption }))
    }
    return moments && moments.length > 0 ? moments.map((m) => ({ ...photoOf(m), caption: m.caption, lat: m.lat, lng: m.lng })) : library
  }, [video, clips, moments, library])
  const theme = themes.find((t) => t.id === draft.themeId)?.definition ?? null
  const layout: LayoutDefinition | null = useMemo(() => {
    const scene = layouts.find((l) => l.id === draft.layoutId)?.definition
    if (scene) return scene
    const legacy = REGISTERED_LAYOUT_IDS.find((id) => legacyLayoutFor(id) === draft.layout)
    return legacy ? { layout: legacy } : null
  }, [layouts, draft.layoutId, draft.layout])
  const transition = useMemo(
    () => ({
      transitionIn: draft.transitionIn || null,
      transitionMs: draft.transitionMs ? Number(draft.transitionMs) : null,
      transitionEasing: draft.transitionEasing || null,
    }),
    [draft.transitionIn, draft.transitionMs, draft.transitionEasing],
  )
  const scene = useMemo(
    () => ({ theme, layout, title: draft.title || 'Untitled chapter', tagline: draft.tagline || null, wallpaper: draft.wallpaper || null, frame: draft.frame || null, videoParticles: particlesChoice(draft.videoParticles) }),
    [theme, layout, draft.title, draft.tagline, draft.wallpaper, draft.frame, draft.videoParticles],
  )
  return <ScenePreview label="Chapter preview" scene={scene} photos={photos} transition={transition} />
}
