import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useThemeLayers } from '../features/theme/useThemeLayers'
import { applyTokens } from './applyTokens'
import { WORLD_THEMES, type Mode, type WorldThemeId } from './registry'

interface ThemeScopeProps {
  worldTheme: WorldThemeId
  /** Pins the scope to one mode; default follows the site mode. */
  mode?: Mode
  children: ReactNode
}

/**
 * Applies a world theme's tokens to its subtree only: data-world-theme (+ data-mode) and the token custom properties
 * on a `display: contents` wrapper, so layout is untouched and the rest of the app keeps the site palette.
 * While mounted, <html data-world-theme> names the open world theme for page-level hooks.
 */
export function ThemeScope({ worldTheme, mode, children }: ThemeScopeProps) {
  const ref = useRef<HTMLDivElement>(null)
  const site = useThemeLayers()
  const scopeMode = mode ?? site.mode
  const entry = WORLD_THEMES[worldTheme]

  useLayoutEffect(() => {
    if (ref.current) applyTokens(ref.current, entry.tokens[scopeMode], entry.fonts)
  }, [entry, scopeMode])

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.worldTheme = worldTheme
    return () => {
      // a newer scope (the next world during a route change) may already own the attribute
      if (root.dataset.worldTheme === worldTheme) delete root.dataset.worldTheme
    }
  }, [worldTheme])

  return (
    <div ref={ref} data-world-theme={worldTheme} data-mode={scopeMode} style={{ display: 'contents' }}>
      {children}
    </div>
  )
}
