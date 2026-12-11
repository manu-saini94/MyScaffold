import { Suspense, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { applyTokens } from '../../../themes/applyTokens'
import { SITE_THEME } from '../../../themes/registry'
import { useThemeLayers } from '../../theme/useThemeLayers'
import type { Mode } from '../../../themes/registry'
import { LayoutBoundary } from '../../world/LayoutBoundary'
import worldStyles from '../../world/World.module.scss'
import { resolveLayout } from '../layouts/registry'
import { useSceneLayer } from '../sceneLayer'
import { SceneScope } from '../theme/SceneScope'
import type { ThemeDefinition } from '../theme/schema'
import type { LayoutDefinition } from '../layouts/schema'
import type { FrameChoice } from '../wallpapers/catalog'
import { drawnFrame, dressed } from '../wallpapers/chapterTheme'
import type { WallpaperRef } from '../wallpapers/videos'
import { WallpaperScope } from '../wallpapers/WallpaperScope'
import { sampleWorld, type SamplePhoto } from './sampleChapter'
import styles from './Preview.module.scss'

export interface PreviewScene {
  theme: ThemeDefinition | null
  layout: LayoutDefinition | null
  title?: string
  tagline?: string | null
  /** The chapter's own wallpaper: in place of the theme's background, or behind the plain look. */
  wallpaper?: WallpaperRef | null
  /** The chapter's own frame: in place of the theme's, or 'none' to take it off. */
  frame?: FrameChoice | null
  /** The chapter's say on particles over a video; unset is the theme's. */
  videoParticles?: boolean | null
}

/** The theme a preview wears, its wallpaper and frame in place (null: the plain look). */
export function previewTheme(scene: PreviewScene): ThemeDefinition | null {
  const { theme, wallpaper = null, frame = null, videoParticles = null } = scene
  return theme && dressed(theme, { wallpaper, frame, videoParticles })
}

interface ChapterSampleProps {
  scene: PreviewScene
  photos: readonly SamplePhoto[]
  /** Pins the theme to one side; default follows the site toggle. */
  mode?: Mode
  /** Thumbnails of a theme skip the layout (the text and cards are what a theme changes). */
  withLayout?: boolean
  /** A thumbnail: no cursor (it would follow the pointer over the whole card), layout paused, no colour morph. */
  still?: boolean
  /** False draws the theme's look without its moving layers (ambient, overlays): a card waiting for a live slot. */
  animated?: boolean
}

const noop = () => undefined

/**
 * A chapter as the viewer sees it, with placeholder text: the chapter header (the real chapter's classes), body text,
 * a link and a button, a band of cards, then the layout drawing the sample photos. Inside the theme's own scope, so
 * every colour, face, ambient layer and overlay is the engine's.
 */
export function ChapterSample({ scene, photos, mode, withLayout = true, still = false, animated = true }: ChapterSampleProps) {
  const { headingId, paused } = useSceneLayer()
  const world = useMemo(() => sampleWorld({ title: scene.title, tagline: scene.tagline, photos, layout: scene.layout }), [scene, photos])
  const layout = useMemo(() => resolveLayout(world, false), [world])
  const theme = useMemo(() => {
    const t = previewTheme(scene)
    if (!t) return null
    const quiet = animated ? t : { ...t, ambient: { ...t.ambient, layer: 'none' as const }, overlays: [] }
    return still ? { ...quiet, cursor: 'none' as const } : quiet
  }, [scene, still, animated])
  const Layout = layout.entry.component

  const content: ReactNode = (
    <article className={styles.sample}>
      <header className={worldStyles.head}>
        <h1 id={headingId} className={worldStyles.title}>
          {world.title}
        </h1>
        {world.tagline && <p className={worldStyles.sub}>{world.tagline}</p>}
      </header>
      <div className={styles.lead}>
        <p>
          The words of a chapter read like this, with <a href="#sample">a link</a> and <span className={styles.muted}>a quieter line beside it</span>.
        </p>
        <p className={styles.actions}>
          <button type="button" className={worldStyles.cta}>
            A button
          </button>
        </p>
        <div className={styles.cards}>
          {['Morning', 'Evening'].map((label) => (
            <section key={label} className={styles.card}>
              <h2>{label}</h2>
              <p className={styles.muted}>A card on the chapter.</p>
            </section>
          ))}
        </div>
      </div>
      {withLayout &&
        (world.moments.length === 0 ? (
          <p className={styles.noPhotos}>Import photos to see this layout with your own pictures.</p>
        ) : (
          <LayoutBoundary>
            <Suspense fallback={<div className={worldStyles.layoutLoading} role="status" aria-label="Loading photos" />}>
              <Layout key={layout.id} world={world} params={layout.params} paused={paused || still} onFinished={noop} onOpenPhoto={noop} />
            </Suspense>
          </LayoutBoundary>
        ))}
    </article>
  )
  if (theme) {
    return (
      <SceneScope theme={theme} mode={mode} morphMs={still ? 0 : undefined} wallpaperStill={!animated}>
        {content}
      </SceneScope>
    )
  }
  return (
    <PlainScope mode={mode}>
      {scene.wallpaper || drawnFrame(scene.frame) ? (
        <WallpaperScope id={scene.wallpaper ?? null} frame={drawnFrame(scene.frame)} particles={!!scene.videoParticles} mode={mode} still={!animated}>
          {content}
        </WallpaperScope>
      ) : (
        content
      )}
    </PlainScope>
  )
}

/**
 * A chapter with no theme wears the site's own look, pinned to `mode` like a theme scope: the site theme's full token
 * set for that mode is written on this element (applyTokens, as on <html>), so a "Light" pane stays light while the
 * site toggle is dark.
 */
export function PlainScope({ mode, children }: { mode?: Mode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const site = useThemeLayers()
  const shown = mode ?? site.mode
  useLayoutEffect(() => {
    if (ref.current) applyTokens(ref.current, SITE_THEME.tokens[shown], SITE_THEME.fonts)
  }, [shown])
  return (
    <div ref={ref} className={styles.plain} data-plain-mode={shown}>
      {children}
    </div>
  )
}
