/**
 * What a chapter wears once its wallpaper (docs/wallpapers.md) is taken into account. With a theme, the wallpaper
 * replaces the theme's background in both modes, so the engine counts its wash when it picks readable text colours
 * (readableText.ts). Without a theme the chapter keeps the plain site look and the wallpaper is only drawn behind it
 * (WallpaperScope); the site's text reads on every wash (catalog.test.ts) and on any video through its plain veil
 * (videos.test.ts). A frame (the chapter's own, else the theme's; 'none' for neither) lies over the background and
 * changes no colour. Particles over a video are off unless the theme or the chapter turns them on.
 */
import { parseViewerTheme } from '../theme/ThemeEngine'
import type { ThemeDefinition } from '../theme/schema'
import { useEffect, useMemo } from 'react'
import { isWallpaperId, NO_FRAME, type FrameChoice, type WallpaperId } from './catalog'
import { isWallpaperRef, rememberVideoTones, useVideoTonesVersion, type WallpaperRef } from './videos'

/** A wallpaper reference from the API (a drawn id or `video:<id>`), or null for anything else. */
export function parseWallpaper(raw: unknown): WallpaperRef | null {
  return isWallpaperRef(raw) ? raw : null
}

/** A chapter's frame from the API (a drawn border's id, or 'none'), or null for anything else. */
export function parseFrame(raw: unknown): FrameChoice | null {
  return raw === NO_FRAME || isWallpaperId(raw) ? raw : null
}

/** The border to draw for a chapter's frame choice, if any. */
export function drawnFrame(choice: FrameChoice | null | undefined): WallpaperId | null {
  return choice && choice !== NO_FRAME ? choice : null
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
  /** For a plain chapter only: its frame. A themed chapter's is `theme.frame`. */
  plainFrame: WallpaperId | null
  /** For a plain chapter only: particles fall over its video. A themed chapter's is `theme.videoParticles`. */
  plainParticles?: boolean
}

/** What the chapter itself says over its theme; null is nothing. */
export interface ChapterChoices {
  wallpaper: WallpaperRef | null
  frame: FrameChoice | null
  videoParticles: boolean | null
}

/** `theme` as the chapter wears it; the theme itself when the chapter says nothing. */
export function dressed(theme: ThemeDefinition, { wallpaper, frame, videoParticles }: ChapterChoices): ThemeDefinition {
  const worn = wallpaper ? withWallpaper(theme, wallpaper) : theme
  if (!frame && videoParticles === null) return worn
  return {
    ...worn,
    ...(frame && { frame: drawnFrame(frame) ?? undefined }),
    ...(videoParticles !== null && { videoParticles }),
  }
}

/**
 * The chapter's look from the viewer API's `sceneTheme`, `wallpaper`, `frame` and `videoParticles`. Pure: it keeps no
 * video tones.
 */
export function chapterLook(rawTheme: unknown, rawWallpaper: unknown, rawFrame?: unknown, rawParticles?: unknown): ChapterLook {
  const theme = parseViewerTheme(rawTheme)
  const choices: ChapterChoices = {
    wallpaper: parseWallpaper(rawWallpaper),
    frame: parseFrame(rawFrame),
    videoParticles: typeof rawParticles === 'boolean' ? rawParticles : null,
  }
  if (theme) return { theme: dressed(theme, choices), plainWallpaper: null, plainFrame: null }
  return {
    theme: null,
    plainWallpaper: choices.wallpaper,
    plainFrame: drawnFrame(choices.frame),
    ...(choices.videoParticles && { plainParticles: true }),
  }
}

/**
 * chapterLook for a component: the tones of the chapter's uploaded `videos` are kept in an effect (never while
 * rendering, which would update other components mid-render), and the look is computed again once they are known.
 */
export function useChapterLook(
  rawTheme: unknown,
  rawWallpaper: unknown,
  videos: readonly { id: unknown; tones: unknown }[] | null | undefined,
  rawFrame?: unknown,
  rawParticles?: unknown,
): ChapterLook {
  useEffect(() => rememberVideoTones(videos), [videos])
  const tones = useVideoTonesVersion()
  // `tones` is a dependency on purpose: the engine reads the kept tones when it colours the theme
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => chapterLook(rawTheme, rawWallpaper, rawFrame, rawParticles), [rawTheme, rawWallpaper, rawFrame, rawParticles, tones])
}
