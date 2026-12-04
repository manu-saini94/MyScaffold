/**
 * Uploaded video wallpapers (docs/wallpapers.md, Phase 2c). A live wallpaper slot (a theme's `live` background, a
 * chapter's own wallpaper) holds a WallpaperRef: one of the drawn WallpaperIds, or `video:<id>`, a video the admin
 * uploaded. The bytes come from our own origin only (/api/media/{id}/video and /poster); nothing here is a URL the
 * API sends.
 *
 * A video's tones (top, centre, bottom of its first frame, sampled when it was uploaded) arrive with the chapter or the
 * admin's list and are kept here, so the theme engine can count them like a drawn wallpaper's wash.
 */
import { useSyncExternalStore } from 'react'
import type { Mode } from '../../../themes/registry'
import { isWallpaperId, wallpaperTones, type WallpaperId } from './catalog'

export const VIDEO_PREFIX = 'video:'
export type VideoRef = `video:${string}`
export type WallpaperRef = WallpaperId | VideoRef

const VIDEO_ID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/
/** `video:` and an upper-case ULID, exactly (the server's WallpaperRef and the V14 CHECK say the same). */
const VIDEO_REF_PATTERN = /^video:[0-7][0-9A-HJKMNP-TV-Z]{25}$/
const HEX = /^#[0-9a-f]{6}$/

/**
 * How much of a video shows through the soft veil laid behind the content column, the page colour at the rest. A
 * themed chapter counts its tones at this opacity (ThemeContrast.VIDEO_SHOW mirrors it, pinned by
 * contrast-parity.json); the engine then picks text that reads on them.
 */
export const VIDEO_SHOW = 0.45
/**
 * A plain chapter (no theme) keeps the site's fixed text colours, so its veil lets less through: at this opacity the
 * site text and muted text read on any video, black or white (pinned by videos.test.ts).
 */
export const PLAIN_VIDEO_SHOW = 0.18

export function isVideoRef(value: unknown): value is VideoRef {
  return typeof value === 'string' && VIDEO_REF_PATTERN.test(value)
}

export function isWallpaperRef(value: unknown): value is WallpaperRef {
  return isWallpaperId(value) || isVideoRef(value)
}

/** The video id of `ref`, or null for a drawn wallpaper. */
export function videoIdOf(ref: WallpaperRef): string | null {
  return isVideoRef(ref) ? ref.slice(VIDEO_PREFIX.length) : null
}

export function videoRef(id: string): VideoRef {
  return `${VIDEO_PREFIX}${id}`
}

export function videoUrl(id: string): string {
  if (!VIDEO_ID.test(id)) throw new Error('not a video id')
  return `/api/media/${id}/video`
}

export function posterUrl(id: string): string {
  if (!VIDEO_ID.test(id)) throw new Error('not a video id')
  return `/api/media/${id}/poster`
}

const tones = new Map<string, readonly string[]>()
let tonesVersion = 0
const tonesListeners = new Set<() => void>()

/**
 * Keeps the tones of the videos a response named (ids and colours checked; anything else is skipped). Components
 * that compute colours from them re-render through useVideoTonesVersion when a new one arrives.
 */
export function rememberVideoTones(videos: readonly { id: unknown; tones: unknown }[] | null | undefined): void {
  let changed = false
  for (const v of videos ?? []) {
    if (typeof v.id !== 'string' || !VIDEO_ID.test(v.id) || !Array.isArray(v.tones)) continue
    const list = v.tones.filter((t): t is string => typeof t === 'string' && HEX.test(t))
    if (list.length !== 3 || tones.get(v.id)?.join() === list.join()) continue
    tones.set(v.id, list)
    changed = true
  }
  if (!changed) return
  tonesVersion++
  for (const notify of tonesListeners) notify()
}

function subscribeTones(onChange: () => void): () => void {
  tonesListeners.add(onChange)
  return () => void tonesListeners.delete(onChange)
}

/** A number that changes whenever a video's tones are first known: a dependency for colours computed from them. */
export function useVideoTonesVersion(): number {
  return useSyncExternalStore(subscribeTones, () => tonesVersion, () => tonesVersion)
}

/** The sampled tones of video `id` (top, centre, bottom), or none while unknown. A fresh array per call. */
export function videoTones(id: string): string[] {
  return [...(tones.get(id) ?? [])]
}

/** `hex` at VIDEO_SHOW opacity: textTones composites it over the page, as the veil does on screen. */
export function throughVeil(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${VIDEO_SHOW})`
}

/**
 * The tones a contrast check counts for a live background side: a drawn wallpaper's wash, or a video's sampled tones
 * seen through the veil (none while unknown, as the server does for a video it has not got).
 */
export function liveTones(ref: WallpaperRef, mode: Mode): string[] {
  const video = videoIdOf(ref)
  if (video) return videoTones(video).map(throughVeil)
  return isWallpaperId(ref) ? wallpaperTones(ref, mode) : []
}
