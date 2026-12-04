/**
 * What a chapter wears once its wallpaper (docs/wallpapers.md) is taken into account. With a theme, the wallpaper
 * replaces the theme's background in both modes, so the engine counts its wash when it picks readable text colours
 * (readableText.ts). Without a theme the chapter keeps the plain site look and the wallpaper is only drawn behind it
 * (WallpaperScope); the site's text reads on every wash (catalog.test.ts) and on any video through its plain veil
 * (videos.test.ts).
 */
import { parseViewerTheme } from '../theme/ThemeEngine'
import type { ThemeDefinition } from '../theme/schema'
import { useEffect, useMemo } from 'react'
import { isWallpaperRef, rememberVideoTones, useVideoTonesVersion, type WallpaperRef } from './videos'

/** A wallpaper reference from the API (a drawn id or `video:<id>`), or null for anything else. */
export function parseWallpaper(raw: unknown): WallpaperRef | null {
  return isWallpaperRef(raw) ? raw : null
}

/** `theme` with its background replaced by `id` in both modes. */
export function withWallpaper(theme: ThemeDefinition, id: WallpaperRef): ThemeDefinition {
  return { ...theme, background: { type: 'live', value: { light: id, dark: id } } }
}

export interface ChapterLook {
  /** The theme to scope the chapter in (with the wallpaper in place), or null for the plain look. */
  theme: ThemeDefinition | null
  /** For a plain chapter only: the wallpaper drawn behind it. */
  plainWallpaper: WallpaperRef | null
}

/** The chapter's look from the viewer API's `sceneTheme` and `wallpaper`. Pure: it keeps no video tones. */
export function chapterLook(rawTheme: unknown, rawWallpaper: unknown): ChapterLook {
  const theme = parseViewerTheme(rawTheme)
  const wallpaper = parseWallpaper(rawWallpaper)
  if (theme) return { theme: wallpaper ? withWallpaper(theme, wallpaper) : theme, plainWallpaper: null }
  return { theme: null, plainWallpaper: wallpaper }
}

/**
 * chapterLook for a component: the tones of the chapter's uploaded `videos` are kept in an effect (never while
 * rendering, which would update other components mid-render), and the look is computed again once they are known.
 */
export function useChapterLook(
  rawTheme: unknown,
  rawWallpaper: unknown,
  videos: readonly { id: unknown; tones: unknown }[] | null | undefined,
): ChapterLook {
  useEffect(() => rememberVideoTones(videos), [videos])
  const tones = useVideoTonesVersion()
  // `tones` is a dependency on purpose: the engine reads the kept tones when it colours the theme
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => chapterLook(rawTheme, rawWallpaper), [rawTheme, rawWallpaper, tones])
}
