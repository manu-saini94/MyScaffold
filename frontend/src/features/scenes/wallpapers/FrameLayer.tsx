import { Suspense, useRef, type CSSProperties } from 'react'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import type { Mode } from '../../../themes/registry'
import { lightEffects } from '../../worlds/transitions/play'
import { useActivity } from '../ambient/activity'
import { useSceneLayer } from '../sceneLayer'
import type { WallpaperId } from './catalog'
import { WALLPAPER_ART } from './registry'
import { useWallpaperHold } from './useWallpaperHold'
import styles from './Wallpaper.module.scss'

export interface FrameLayerProps {
  /** Whose border art to draw: the frames are the drawn wallpapers' own, without their wash or falling layer. */
  id: WallpaperId
  mode: Mode
  /** One still frame (a preview waiting for a live slot). */
  still?: boolean
}

/**
 * A chapter's 4-edge frame: a see-through fixed layer drawn after the background (wallpaper, video, ambient) and
 * under the content. Its corners sway only on a capable device: reduced motion, a phone or a slow device
 * (lightEffects) and a still preview hold it; a hidden tab and the old chapter of a transition pause it; scrolling
 * does not. The contrast check does not count it, as for a wallpaper's own border: it hugs the edges.
 */
export function FrameLayer({ id, mode, still = false }: FrameLayerProps) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const running = useActivity(ref)
  const { paused } = useSceneLayer()
  const { held: holding, hold } = useWallpaperHold(paused)
  const Art = WALLPAPER_ART[id]
  const held = still || reduced || lightEffects()
  const style: CSSProperties = { pointerEvents: 'none' }
  return (
    <div
      ref={ref}
      className={`${styles.root} ${styles.frameRoot}`}
      style={style}
      aria-hidden="true"
      data-part="frame"
      data-frame-layer={id}
      data-still={held ? '' : undefined}
      data-paused={running && !holding ? undefined : ''}
    >
      <Suspense fallback={null}>
        <Art mode={mode} still={held} hold={hold} only="frame" />
      </Suspense>
    </div>
  )
}
