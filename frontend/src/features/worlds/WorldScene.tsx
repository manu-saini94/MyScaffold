import { Suspense, useCallback, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ProgressiveImage } from '../../components/ProgressiveImage/ProgressiveImage'
import { useGetWorldQuery } from '../../services/experienceApi'
import { ThemeScope } from '../../themes/ThemeScope'
import type { Mode } from '../../themes/registry'
import { useThemeLayers } from '../theme/useThemeLayers'
import { AMBIENTS } from './ambient/registry'
import { applyWorldPalette } from './palette'
import { PRELOAD_COUNT, SCENE_PHOTO_SIZES } from './preloadImages'
import { Typewriter } from './transitions/Typewriter'
import type { JourneyWorld } from './worlds.config'
import styles from './Worlds.module.scss'

const PHOTOS = 5

/** Writes `world`'s palette (for the site mode) on the element the returned ref lands on. */
export function usePaletteRef(world: JourneyWorld, mode: Mode) {
  const ref = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    if (ref.current) applyWorldPalette(ref.current, world.palette[mode])
  }, [world, mode])
  return ref
}

function SourceContent({ world, slug, active }: { world: JourneyWorld; slug: string; active: boolean }) {
  const { data, isError } = useGetWorldQuery(slug)
  if (isError) return <p className={styles.quiet}>This chapter could not load.</p>
  if (!data) return null
  if (data.locked) return <p className={styles.quiet}>This chapter opens soon.</p>

  const shown = data.moments.slice(0, PHOTOS)
  const lead = shown[0]
  const caption = lead ? (world.captions?.[lead.id] ?? lead.caption ?? '') : ''
  return (
    <>
      {shown.length > 0 && (
        <ul className={styles.photos} role="list">
          {shown.map((m, i) => (
            <li key={m.id} className={styles.photo} style={{ '--i': i } as CSSProperties}>
              <ProgressiveImage media={m.media} alt={world.captions?.[m.id] ?? m.caption ?? `Photo ${i + 1} of ${world.title}`} sizes={SCENE_PHOTO_SIZES} priority={i < PRELOAD_COUNT} />
            </li>
          ))}
        </ul>
      )}
      {caption && <Typewriter key={caption} text={caption} running={active} className={styles.caption} />}
      <Link to={`/world/${encodeURIComponent(slug)}`} className={styles.open} tabIndex={active ? undefined : -1}>
        Open the whole chapter
      </Link>
    </>
  )
}

interface WorldSceneProps {
  world: JourneyWorld
  /** Settled on screen: captions type, the layer takes input. False while it enters or leaves. */
  active: boolean
  /** Receives the layer element (null on unmount), for the stage's transitions. */
  onLayer?: (el: HTMLElement | null) => void
}

/**
 * One world layer: paint, atmosphere, ambient and content, each a `data-part` the transitions address. Scoped to the
 * world's registry theme through ThemeScope; its own palette is written on the layer (wallpaper tokens only).
 */
export function WorldScene({ world, active, onLayer }: WorldSceneProps) {
  const { mode } = useThemeLayers()
  const paletteRef = usePaletteRef(world, mode)
  const Ambient = world.ambient === 'none' ? null : AMBIENTS[world.ambient]

  const setRef = useCallback(
    (el: HTMLElement | null) => {
      paletteRef.current = el
      onLayer?.(el)
    },
    [paletteRef, onLayer],
  )

  return (
    <ThemeScope worldTheme={world.scope}>
      <section ref={setRef} className={styles.layer} data-world={world.id} aria-labelledby={`world-${world.id}`} inert={!active}>
        <div data-part="paint" className={styles.paint} />
        <div data-part="wash" className={styles.wash} />
        <div data-part="ambient" className={styles.ambient}>
          {Ambient && (
            <Suspense fallback={null}>
              <Ambient tone={mode} />
            </Suspense>
          )}
        </div>
        <div data-part="content" className={styles.content}>
          <h2 id={`world-${world.id}`} className={styles.title}>
            {world.title}
          </h2>
          {world.subtitle && <p className={styles.subtitle}>{world.subtitle}</p>}
          {world.source && <SourceContent world={world} slug={world.source} active={active} />}
          {world.letter && (
            <article className={styles.letter}>
              <h3 className={styles.letterTitle}>{world.letter.title}</h3>
              <Typewriter key={world.letter.body} text={world.letter.body} running={active} charMs={28} as="div" />
            </article>
          )}
        </div>
      </section>
    </ThemeScope>
  )
}
