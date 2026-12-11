import type { ReactNode } from 'react'
import type { Mode } from '../../../themes/registry'
import { useThemeLayers } from '../../theme/useThemeLayers'
import type { WallpaperId } from './catalog'
import { FrameLayer } from './FrameLayer'
import { LiveWallpaper } from './LiveWallpaper'
import { DEFAULT_VIDEO_FALLING } from './videoFalling'
import type { WallpaperRef } from './videos'
import styles from './Wallpaper.module.scss'

interface WallpaperScopeProps {
  /** The wallpaper behind; null for a frame alone. */
  id: WallpaperRef | null
  /** The chosen frame, drawn over the wallpaper. */
  frame?: WallpaperId | null
  /** Particles fall over a video wallpaper. */
  particles?: boolean
  /** Pins the look to one side; default follows the site toggle. */
  mode?: Mode
  /** Holds the wallpaper still (a preview waiting for a live slot). */
  still?: boolean
  children: ReactNode
}

/**
 * A plain chapter (no theme) with a wallpaper, a frame or both: wallpaper, frame, then the content in its own layer. Nothing
 * else changes: the site's tokens, faces and colours stay as they are (a video lays its denser plain veil for them).
 */
export function WallpaperScope({ id, frame, particles = false, mode, still = false, children }: WallpaperScopeProps) {
  const site = useThemeLayers()
  return (
    <div className={styles.scope}>
      {id && (
        <LiveWallpaper id={id} mode={mode ?? site.mode} still={still} plain framed={!!frame} videoParticles={particles ? DEFAULT_VIDEO_FALLING : null} />
      )}
      {frame && <FrameLayer key={frame} id={frame} mode={mode ?? site.mode} still={still} />}
      <div className={styles.content} data-part="content">
        {children}
      </div>
    </div>
  )
}
