import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useThemeLayers } from '../features/theme/useThemeLayers'
import { applyWallpaper, clearWallpaper } from './applyTokens'
import { WORLD_THEMES, type Mode, type WorldThemeId } from './registry'

interface ThemeScopeProps {
  /** null: no wallpaper (the site background), with the same wrapper, so a container can switch without a remount. */
  worldTheme: WorldThemeId | null
  /** Pins the scope to one mode; default follows the site mode. */
  mode?: Mode
  children: ReactNode
}

/**
 * Lays a world theme's wallpaper over its subtree only: data-world-theme (+ data-mode) and the wallpaper tokens
 * (background, atmosphere, decorative line-art) on a `display: contents` wrapper, so layout is untouched. Text,
 * surfaces and accents stay the site theme's. Wraps ANY container (WorldFrame today; other stages may scope their own
 * wallpaper the same way). While mounted, <html data-world-theme> names the newest scope's theme.
 */
export function ThemeScope({ worldTheme, mode, children }: ThemeScopeProps) {
  const ref = useRef<HTMLDivElement>(null)
  const site = useThemeLayers()
  const scopeMode = mode ?? site.mode
  const entry = worldTheme ? WORLD_THEMES[worldTheme] : null

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (entry) applyWallpaper(el, entry.wallpaper[scopeMode])
    else clearWallpaper(el)
  }, [entry, scopeMode])

  useLayoutEffect(() => {
    if (!worldTheme) return
    const root = document.documentElement
    root.dataset.worldTheme = worldTheme
    return () => {
      // a newer scope (the next world during a route change) may already own the attribute
      if (root.dataset.worldTheme === worldTheme) delete root.dataset.worldTheme
    }
  }, [worldTheme])

  return (
    <div ref={ref} data-world-theme={worldTheme ?? undefined} data-mode={worldTheme ? scopeMode : undefined} style={{ display: 'contents' }}>
      {children}
    </div>
  )
}
