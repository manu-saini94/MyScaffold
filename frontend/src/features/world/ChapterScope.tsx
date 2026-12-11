import type { ReactNode } from 'react'
import type { Mode } from '../../themes/registry'
import { PlainScope } from '../scenes/preview/ChapterSample'
import { SceneScope } from '../scenes/theme/SceneScope'
import type { ChapterLook } from '../scenes/wallpapers/chapterTheme'
import { WallpaperScope } from '../scenes/wallpapers/WallpaperScope'

interface ChapterScopeProps {
  look: ChapterLook
  /** Pins the chapter to one mode (the admin's full-screen test); default follows the site toggle, as for the viewer. */
  mode?: Mode
  children: ReactNode
}

/**
 * What a chapter is wrapped in: its theme's scope (the wallpaper and frame already in place), or, with no theme, the
 * plain site look with its wallpaper and frame if it has them. Shared by the viewer's chapter and the admin's test.
 */
export function ChapterScope({ look: { theme, plainWallpaper, plainFrame, plainParticles }, mode, children }: ChapterScopeProps) {
  if (theme) return <SceneScope theme={theme} mode={mode}>{children}</SceneScope>
  const wallpapered = plainWallpaper || plainFrame ? (
    <WallpaperScope id={plainWallpaper} frame={plainFrame} particles={plainParticles} mode={mode}>
      {children}
    </WallpaperScope>
  ) : (
    children
  )
  return mode ? <PlainScope mode={mode}>{wallpapered}</PlainScope> : wallpapered
}
