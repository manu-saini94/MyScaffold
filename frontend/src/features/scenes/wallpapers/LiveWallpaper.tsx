import { lazy, Suspense, useRef, type CSSProperties } from 'react'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import type { Mode } from '../../../themes/registry'
import { useActivity } from '../ambient/activity'
import { useSceneLayer } from '../sceneLayer'
import { isWallpaperId, WALLPAPERS, type Falling, type WallpaperId } from './catalog'
import { WALLPAPER_ART } from './registry'
import { useWallpaperHold } from './useWallpaperHold'
import { VideoWallpaper } from './VideoWallpaper'
import { videoIdOf, type WallpaperRef } from './videos'
import styles from './Wallpaper.module.scss'

const VideoParticles = lazy(() => import('./VideoParticles'))

export interface LiveWallpaperProps {
  /** A drawn wallpaper, or an uploaded video (`video:<id>`, drawn by VideoWallpaper). */
  id: WallpaperRef
  mode: Mode
  /** One still frame (a preview waiting for a live slot); reduced motion always holds it still. */
  still?: boolean
  /** A chapter without a theme (WallpaperScope): a video lays a denser veil, for the site's fixed text colours. */
  plain?: boolean
  /** A chosen frame is drawn over it (FrameLayer): a drawn wallpaper then leaves out its own border. */
  framed?: boolean
  /** Particles to fall over an uploaded video; a drawn wallpaper brings its own and ignores this. */
  videoParticles?: Falling | null
}

/** The mode's wash and inks as the layer's custom properties (catalogue colours only, never free text). */
function paint(id: WallpaperId, mode: Mode): CSSProperties {
  const { wash, frame } = WALLPAPERS[id]
  const w = wash[mode]
  const f = frame[mode]
  return {
    pointerEvents: 'none',
    '--wp-wash-top': w.top,
    '--wp-wash-centre': w.centre,
    '--wp-wash-bottom': w.bottom,
    '--wp-bloom': f.bloom,
    '--wp-bloom-2': f.bloom2,
    '--wp-line': f.line,
    '--wp-heart': f.heart,
    '--wp-leaf': f.leaf,
    '--wp-stem': f.stem,
    '--wp-glow': f.glow,
  } as CSSProperties
}

/**
 * A live wallpaper: a fixed, full-viewport layer behind the content. The wash paints at once; the border frame and
 * the falling layer are the wallpaper's own lazy chunk, with the wash and a soft corner tint as the still meanwhile.
 * Decorative only: hidden from assistive tech and never takes the pointer. Under reduced motion everything holds one
 * still frame; in a hidden tab and while it is the old chapter of a running transition,
 * everything pauses (useWallpaperHold); scrolling never pauses it. An uploaded video is VideoWallpaper's, under the same rules.
 */
export function LiveWallpaper({ id, mode, still = false, plain = false, framed = false, videoParticles }: LiveWallpaperProps) {
  const video = videoIdOf(id)
  if (video) {
    return (
      <>
        <VideoWallpaper id={video} still={still} plain={plain} />
        {videoParticles && (
          <Suspense fallback={null}>
            <VideoParticles spec={videoParticles} mode={mode} still={still} />
          </Suspense>
        )}
      </>
    )
  }
  return isWallpaperId(id) ? <DrawnWallpaper id={id} mode={mode} still={still} framed={framed} /> : null
}

function DrawnWallpaper({ id, mode, still, framed }: { id: WallpaperId; mode: Mode; still: boolean; framed: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const running = useActivity(ref)
  const { paused } = useSceneLayer()
  const { held: holding, hold } = useWallpaperHold(paused)
  const Art = WALLPAPER_ART[id]
  const held = reduced || still
  return (
    <div
      ref={ref}
      className={styles.root}
      style={paint(id, mode)}
      aria-hidden="true"
      data-part="wallpaper"
      data-wallpaper={id}
      data-mode={mode}
      data-still={held ? '' : undefined}
      data-paused={running && !holding ? undefined : ''}
    >
      <Suspense fallback={<div data-wallpaper-still="" className={styles.still} />}>
        <Art mode={mode} still={held} hold={hold} only={framed ? 'falling' : undefined} />
      </Suspense>
    </div>
  )
}
