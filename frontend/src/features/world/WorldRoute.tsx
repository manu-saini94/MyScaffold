import { useMemo, useState } from 'react'
import { Navigate, useLocation, useNavigationType, useParams } from 'react-router-dom'
import { skipToken } from '@reduxjs/toolkit/query/react'
import { useAppDispatch } from '../../app/hooks'
import { useGetWorldQuery } from '../../services/experienceApi'
import { sceneHeadingId } from '../scenes/sceneLayer'
import { SceneStage } from '../scenes/SceneStage'
import { resolveChapterAudio } from '../scenes/theme/audio'
import { parseViewerTheme } from '../scenes/theme/ThemeEngine'
import { ChapterView } from './ChapterView'
import { makeChapterPreload } from './chapterPreload'
import { navigationOrigin } from './navOrigin'
import { WorldFrame } from './WorldFrame'

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

function errorStatus(error: unknown): unknown {
  return (error as { status?: unknown } | undefined)?.status
}

const renderChapter = (slug: string) => <ChapterView slug={slug} />

/**
 * Lazy route entry for /world/:slug. The route stays mounted from one chapter to the next (Shell keys every
 * /world/* path alike), so a new slug, from NextChapter or the browser's back and forward, is a transition on the
 * chapter stage rather than a remount. Unknown slug (404/400) -> home. The frame's music and chrome follow the chapter
 * the URL names. A 401 is handled globally (back to the lock screen).
 */
export default function WorldRoute() {
  const { slug = '' } = useParams()
  const location = useLocation()
  const origin = navigationOrigin(useNavigationType(), location.state)
  // the frame is labelled by the settled chapter's title heading (each stage layer has its own id)
  const [titleId, setTitleId] = useState(() => sceneHeadingId(0))
  const dispatch = useAppDispatch()
  const load = useMemo(() => makeChapterPreload(dispatch), [dispatch])
  const valid = SLUG.test(slug) && slug.length <= 64
  // `currentData` is this slug's own answer: never the previous chapter's while the next one loads
  const { currentData, data, error } = useGetWorldQuery(valid ? slug : skipToken)
  const sceneTheme = currentData?.sceneTheme
  const theme = useMemo(() => parseViewerTheme(sceneTheme), [sceneTheme])

  const status = errorStatus(error)
  if (!valid || (!currentData && (status === 404 || status === 400))) return <Navigate to="/" replace />

  // a locked chapter's look carries no song; its own music is silence until it opens
  const music = resolveChapterAudio(currentData ? (currentData.locked ? null : currentData.musicUrl) : undefined, currentData?.locked ? null : theme)
  return (
    <WorldFrame
      slug={slug}
      accent={data?.themeAccent}
      musicUrl={music.url}
      musicVolume={music.volume}
      musicLoop={music.loop}
      worldTheme={data?.worldTheme}
      labelledBy={titleId}
    >
      <SceneStage target={slug} origin={origin} load={load} render={renderChapter} onSettle={(_, id) => setTitleId(id)} />
    </WorldFrame>
  )
}
