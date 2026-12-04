import type { ReactNode } from 'react'
import type { Mode } from '../../../themes/registry'
import { useThemeLayers } from '../../theme/useThemeLayers'
import { LiveWallpaper } from './LiveWallpaper'
import type { WallpaperRef } from './videos'
import styles from './Wallpaper.module.scss'

interface WallpaperScopeProps {
  id: WallpaperRef
  /** Pins the look to one side; default follows the site toggle. */
  mode?: Mode
  /** Holds the wallpaper still (a preview waiting for a live slot). */
  still?: boolean
  children: ReactNode
}

/**
 * A plain chapter (no theme) with a wallpaper: the wallpaper behind, the content above it in its own layer. Nothing
 * else changes: the site's tokens, faces and colours stay as they are (a video lays its denser plain veil for them).
 */
export function WallpaperScope({ id, mode, still = false, children }: WallpaperScopeProps) {
  const site = useThemeLayers()
  return (
    <div className={styles.scope}>
      <LiveWallpaper id={id} mode={mode ?? site.mode} still={still} plain />
      <div className={styles.content} data-part="content">
        {children}
      </div>
    </div>
  )
}
