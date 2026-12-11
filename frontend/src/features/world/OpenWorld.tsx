import { Suspense, useCallback, useMemo, useState } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { Lightbox } from '../../components/Lightbox/Lightbox'
import { momentsToSlides } from '../../components/Lightbox/slides'
import type { OpenWorldDetail } from '../../types/api'
import { SealedLetters } from '../letters'
import { resolveLayout } from '../scenes/layouts/registry'
import { useNarrowViewport } from '../scenes/layouts/useNarrowViewport'
import { IntroCard } from './IntroCard'
import { LayoutBoundary } from './LayoutBoundary'
import { Outro } from './Outro'
import { recordProgress } from '../../services/progress'
import { clipMoments } from './clips'
import { VideoPlayer } from './VideoPlayer'
import styles from './World.module.scss'
import { useSceneLayer } from '../scenes/sceneLayer'

/** Progress written as soon as the viewer is past the intro, so the home ring shows "started". */
export const STARTED_PROGRESS = 0.05
/** Viewing photos can take progress this far; only reaching the end (onFinished) makes it 1. */
const PHOTOS_SHARE = 0.95

/**
 * An open world: intro card, then the lazy layout, then (once the layout reports the end) the outro. A video chapter
 * draws its posters in the same layouts, and a tap opens the video player instead of the photo viewer. The layout is the
 * chapter's scene layout when the viewer has it, else the legacy `layout`, else gallery-wall (scenes/layouts/registry).
 * `preview` is the admin's full-screen test: the chapter plays as it does for the viewer but records no viewing
 * progress, and the outro leads nowhere (no next chapter, no way home).
 */
export function OpenWorld({ world, preview = false }: { world: OpenWorldDetail; preview?: boolean }) {
  // the old chapter of a running transition pauses its layout like an open photo does
  const { headingId, paused: stagePaused } = useSceneLayer()
  const video = world.kind === 'VIDEO'
  const shown = useMemo(() => (video ? { ...world, moments: clipMoments(world.clips ?? []) } : world), [world, video])
  const { slug, moments } = shown
  const [phase, setPhase] = useState<'intro' | 'story'>('intro')
  const [finished, setFinished] = useState(false)
  const [photo, setPhoto] = useState<number | null>(null)
  const slides = useMemo(() => momentsToSlides(moments), [moments])
  const narrow = useNarrowViewport()
  const layout = useMemo(() => resolveLayout(shown, narrow), [shown, narrow])
  const Layout = layout.entry.component

  const record = useCallback(
    (value: number) => {
      if (!preview) recordProgress(slug, value)
    },
    [slug, preview],
  )

  const startStory = useCallback(() => {
    setPhase('story')
    record(STARTED_PROGRESS)
  }, [record])

  const onOpenPhoto = useCallback(
    (index: number) => {
      if (Number.isInteger(index) && index >= 0 && index < moments.length) setPhoto(index)
    },
    [moments.length],
  )

  const onViewPhoto = useCallback(
    (index: number) => {
      record(((index + 1) / Math.max(1, moments.length)) * PHOTOS_SHARE)
    },
    [record, moments.length],
  )

  const onFinished = useCallback(() => {
    record(1)
    setFinished(true)
  }, [record])

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {phase === 'intro' ? (
          <IntroCard key="intro" world={world} onDone={startStory} />
        ) : (
          <m.div key="story" className={styles.story} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.5 } }}>
            <header className={styles.head}>
              <h1 id={headingId} className={styles.title}>
                {world.title}
              </h1>
              {world.tagline && <p className={styles.sub}>{world.tagline}</p>}
            </header>

            <LayoutBoundary>
              <Suspense fallback={<div className={styles.layoutLoading} aria-label="Loading photos" role="status" />}>
                <Layout
                  key={layout.id}
                  world={shown}
                  params={layout.params}
                  paused={photo !== null || stagePaused}
                  onFinished={onFinished}
                  onOpenPhoto={onOpenPhoto}
                />
              </Suspense>
            </LayoutBoundary>

            <SealedLetters world={world} />
            {finished && <Outro world={world} preview={preview} />}
          </m.div>
        )}
      </AnimatePresence>

      {!video && <Lightbox open={photo !== null} slides={slides} index={photo ?? 0} onClose={() => setPhoto(null)} onView={onViewPhoto} />}
      {video && photo !== null && <VideoPlayer clips={world.clips ?? []} index={photo} onClose={() => setPhoto(null)} onView={onViewPhoto} />}
    </>
  )
}
