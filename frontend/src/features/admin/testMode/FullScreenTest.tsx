import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { skipToken } from '@reduxjs/toolkit/query'
import { useGetMomentsQuery, useListClipsQuery, useListWorldsQuery } from '../../../services/adminApi'
import { safeHex } from '../../../services/media'
import { useListLayoutsQuery, useListThemesQuery } from '../../../services/scenesApi'
import type { Mode } from '../../../themes/registry'
import { ChapterScope } from '../../world/ChapterScope'
import { OpenWorld } from '../../world/OpenWorld'
import worldStyles from '../../world/World.module.scss'
import { SceneStage } from '../../scenes/SceneStage'
import { morphLayerTheme, type SceneLoad, type SceneMorph } from '../../scenes/stage'
import { chapterLook, useChapterLook } from '../../scenes/wallpapers/chapterTheme'
import { useThemeLayers } from '../../theme/useThemeLayers'
import { useSamplePhotos } from '../samplePhotos'
import { ProblemAlert } from '../ui'
import { useAdminVideos } from '../VideoWallpapers'
import { draftFromWorld, EMPTY_DRAFT, particlesChoice, type WorldDraft } from '../worldForm'
import type { AdminLayout, AdminTheme, AdminWorld } from '../types'
import { buildTestWorld, momentsOfAdmin, momentsOfPhotos, pickScenes, type TestOverrides } from './buildTestWorld'
import { TestDrawer, type ChapterOption } from './TestDrawer'
import admin from '../Admin.module.scss'
import styles from './FullScreenTest.module.scss'

/** The chapter drawn when the site has none yet: the library's photos under placeholder words. */
const SAMPLE_KEY = 'sample'
/** The chapter being created: it has no id until it is saved. */
const DRAFT_KEY = 'draft'

const SAMPLE_DRAFT: WorldDraft = { ...EMPTY_DRAFT, title: 'Sample chapter', slug: 'sample-chapter', tagline: 'A test with your own photos' }

export interface FullScreenTestProps {
  /** Names the test in the drawer ("Theme: Royal"). */
  title: string
  overrides: TestOverrides
  applyLabel: string
  applyNote: ReactNode
  applying?: boolean
  applyBlocked?: string | null
  onApply: () => void
  onDiscard: () => void
  onBack: () => void
}

/** The settings of the chapter a key names: the edited draft for the chapter being edited, its saved ones otherwise. */
function draftOf(key: string, worlds: readonly AdminWorld[], overrides: TestOverrides): { worldId?: string; draft: WorldDraft } | null {
  if (key === DRAFT_KEY) return overrides.chapter ? { draft: overrides.chapter.draft } : null
  if (key === SAMPLE_KEY) return { draft: SAMPLE_DRAFT }
  const world = worlds.find((w) => w.id === key)
  if (!world) return null
  return overrides.chapter?.worldId === key ? overrides.chapter : { worldId: world.id, draft: draftFromWorld(world) }
}

interface ChapterLayerProps {
  chapter: { worldId?: string; draft: WorldDraft }
  themes: readonly AdminTheme[]
  layouts: readonly AdminLayout[]
  overrides: TestOverrides
  mode: Mode
}

/** One chapter on the stage: its own moments (the admin API), its look, and the viewer's own OpenWorld. */
function ChapterLayer({ chapter, themes, layouts, overrides, mode }: ChapterLayerProps) {
  const momentsQuery = useGetMomentsQuery(chapter.worldId ?? skipToken)
  const { data: moments } = momentsQuery
  const library = useSamplePhotos()
  const { data: worlds } = useListWorldsQuery()
  const video = worlds?.find((w) => w.id === chapter.worldId)?.kind === 'VIDEO'
  const { data: clips } = useListClipsQuery(video && chapter.worldId ? chapter.worldId : skipToken)
  const world = useMemo(() => {
    const scenes = pickScenes(chapter.draft, themes, layouts, overrides)
    // a saved chapter waits for its own photos; one without any (or not created yet) shows the library's
    const list = moments ? (moments.length > 0 ? momentsOfAdmin(moments) : momentsOfPhotos(library)) : chapter.worldId ? [] : momentsOfPhotos(library)
    const built = buildTestWorld({ draft: chapter.draft, moments: list, ...scenes })
    // a video chapter plays its own ready videos; with none yet it shows the library's photos, as a new chapter does
    const ready = video ? (clips?.filter((c) => c.status === 'READY') ?? []) : []
    if (ready.length > 0) return { ...built, kind: 'VIDEO' as const, clips: ready }
    return video && clips ? { ...built, moments: momentsOfPhotos(library) } : built
  }, [chapter, themes, layouts, overrides, moments, library, video, clips])
  const look = useChapterLook(world.sceneTheme, world.wallpaper, undefined, world.frame, world.videoParticles)
  // a request that failed is not a chapter without photos
  if (momentsQuery.isError && !moments) {
    return (
      <div className={styles.failed} data-testid="test-photos-error">
        <p>The photos of this chapter did not load.</p>
        <ProblemAlert error={momentsQuery.error} />
        <button type="button" className={admin.btn} disabled={momentsQuery.isFetching} onClick={() => void momentsQuery.refetch()}>
          Retry
        </button>
      </div>
    )
  }
  return (
    <ChapterScope look={look} mode={mode}>
      <OpenWorld key={world.slug} world={world} preview />
    </ChapterScope>
  )
}

/** The page behind the test cannot be reached by keyboard or screen reader while it is open. */
function useInertPage(host: HTMLElement) {
  useLayoutEffect(() => {
    document.body.appendChild(host)
    const marked = [...document.body.children].filter((el) => el !== host && !el.hasAttribute('inert'))
    for (const el of marked) el.setAttribute('inert', '')
    return () => {
      for (const el of marked) el.removeAttribute('inert')
      host.remove()
    }
  }, [host])
}

/**
 * The full-screen test (docs/ux-round3-plan.md, Phase 3): a real chapter on the real stage, drawn from the editor's
 * unsaved draft, over the whole screen. Nothing is saved from here but through Apply (the editor does that), and no
 * viewing progress is recorded. It lives in the editor's tree (a portal to <body>), so the editor's draft, the one
 * navigation guard and the page's focus all stay where they are.
 */
export function FullScreenTest({ title, overrides, applyLabel, applyNote, applying = false, applyBlocked, onApply, onDiscard, onBack }: FullScreenTestProps) {
  const [host] = useState(() => document.createElement('div'))
  useInertPage(host)
  const site = useThemeLayers()
  const [mode, setMode] = useState<Mode>(site.mode)
  const [picked, setPicked] = useState<string | null>(null)
  const worldsQuery = useListWorldsQuery()
  const themesQuery = useListThemesQuery()
  const layoutsQuery = useListLayoutsQuery()
  const { data: worlds = [] } = worldsQuery
  const themes = themesQuery.data
  const layouts = layoutsQuery.data
  const worldsReady = worldsQuery.data !== undefined
  useAdminVideos()
  const prefix = `test-${useId()}`
  const heading = useRef<HTMLHeadingElement>(null)
  const onBackRef = useRef(onBack)
  useEffect(() => {
    onBackRef.current = onBack
  })

  // focus goes to the drawer, and back to the button that opened the test when it closes
  useEffect(() => {
    const opener = document.activeElement
    heading.current?.focus({ preventScroll: true })
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // a modal (the lightbox) answers its own Escape
      if (e.key !== 'Escape' || (e.target instanceof Element && e.target.closest('[aria-modal="true"]'))) return
      onBackRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const options: ChapterOption[] = useMemo(() => {
    const own = overrides.chapter && !overrides.chapter.worldId ? [{ key: DRAFT_KEY, label: `${overrides.chapter.draft.title.trim() || 'New chapter'} (not created yet)` }] : []
    const saved = worlds.map((w) => ({ key: w.id, label: overrides.chapter?.worldId === w.id ? `${overrides.chapter.draft.title.trim() || w.title} (your draft)` : w.title }))
    const all = [...own, ...saved]
    return all.length > 0 ? all : [{ key: SAMPLE_KEY, label: 'Sample chapter (your library photos)' }]
  }, [worlds, overrides.chapter])
  const chapterKey = picked && options.some((o) => o.key === picked) ? picked : (overrides.chapter?.worldId ?? options[0]!.key)
  const current = worldsReady ? draftOf(chapterKey, worlds, overrides) : null

  const load: SceneLoad = useCallback(
    async (key) => {
      const chapter = draftOf(key, worlds, overrides)
      if (!chapter || !themes || !layouts) return null
      const { theme } = pickScenes(chapter.draft, themes, layouts, overrides)
      const draft = chapter.draft
      return {
        title: draft.title.trim() || 'Untitled chapter',
        theme: chapterLook(theme, draft.wallpaper || null, draft.frame || null, particlesChoice(draft.videoParticles)).theme,
        transitionIn: draft.transitionIn || null,
        transitionMs: draft.transitionMs.trim() === '' ? null : Number(draft.transitionMs),
        transitionEasing: draft.transitionEasing || null,
      }
    },
    [worlds, themes, layouts, overrides],
  )
  // the chapter pins its mode, so the morph between chapters does too (the stage would follow the site toggle)
  const morph: SceneMorph = useCallback((layer, a, b, _site, clock) => morphLayerTheme(layer, a, b, mode, clock), [mode])
  const render = (key: string) => {
    const chapter = draftOf(key, worlds, overrides)
    return chapter && themes && layouts ? <ChapterLayer chapter={chapter} themes={themes} layouts={layouts} overrides={overrides} mode={mode} /> : null
  }

  const accent = safeHex(current?.draft.themeAccent)
  const ready = worldsReady && themes !== undefined && layouts !== undefined && current !== null
  const failed = [worldsQuery, themesQuery, layoutsQuery].filter((q) => q.isError && q.data === undefined)
  return createPortal(
    <div className={styles.root} data-testid="full-screen-test">
      <section
        className={worldStyles.frame}
        tabIndex={-1}
        aria-label="Chapter under test"
        style={{ borderRadius: 0, ...(accent ? { '--world-accent': accent } : {}) } as CSSProperties}
      >
        <div className={worldStyles.plate} aria-hidden="true" />
        <div className={worldStyles.inner}>
          {ready ? (
            <SceneStage target={chapterKey} load={load} morph={morph} headingPrefix={prefix} render={render} />
          ) : failed.length > 0 ? (
            <div className={styles.failed} data-testid="test-load-error">
              <ProblemAlert error={failed[0]!.error} />
              <div className={admin.row}>
                <button type="button" className={admin.btn} onClick={() => failed.forEach((q) => void q.refetch())}>
                  Retry
                </button>
                <button type="button" className={admin.btnGhost} onClick={onBack}>
                  Back to editor
                </button>
              </div>
            </div>
          ) : (
            <p role="status" className={styles.loading}>
              Opening the test...
            </p>
          )}
        </div>
      </section>
      <TestDrawer
        ref={heading}
        title={title}
        mode={mode}
        onMode={setMode}
        chapters={options}
        chapter={chapterKey}
        onChapter={setPicked}
        applyLabel={applyLabel}
        applyNote={applyNote}
        applying={applying}
        applyBlocked={applyBlocked}
        onApply={onApply}
        onDiscard={onDiscard}
        onBack={onBack}
      />
    </div>,
    host,
  )
}
