/** Music shared by the worlds, story mode and the admin: the URL rule, bundled songs, volume ramps and the mute switch. */
import bundledSongs from 'virtual:bundled-songs'

export const MUTE_KEY = 'our-story-music-muted'
export const MUSIC_VOLUME = 0.7
const MAX_LENGTH = 500

/**
 * The songs in frontend/mp3/, served same-origin at /assets/music/<slug> in dev and copied into the jar by the build
 * (plugins/bundledSongs.ts). Sorted by label.
 */
export const BUNDLED_SONGS: readonly { path: string; label: string }[] = bundledSongs

// Mirrors ContentDtos.MUSIC_URL on the server (which stays the authority).
const SONG_PATH = /^\/assets\/music\/[a-z0-9][a-z0-9-]*\.(?:mp3|m4a|ogg|opus)$/
const HTTPS = /^https:\/\/[A-Za-z0-9._:[\]-]+(?:[/?#][^\s<>"'`\\]*)?$/

function hasControlCharacter(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i)
    if (c <= 0x1f || (c >= 0x7f && c <= 0x9f)) return true
  }
  return false
}

/**
 * A song bundled with the app, served same-origin: the only audio a theme may name (ContentDtos.SONG_PATH), since no
 * viewer request may reach a third party.
 */
export function isSongPath(raw: string): boolean {
  return SONG_PATH.test(raw)
}

// Mirrors ContentDtos.NOT_GITHUB: GitHub (and its file hosts) never serve a song the app may play.
const GITHUB_HOST = /^https:\/\/(?:[a-z0-9_-]+\.)*(?:github\.com|githubusercontent\.com)\.?(?:[:/?#]|$)/i

/**
 * A link to GitHub or one of its file hosts. A github.com/.../blob/... link is a web page, not audio, so the player
 * cannot play it; a raw.githubusercontent.com link would play, but it leaves our origin and depends on the public repo
 * keeping the files. The same songs are bundled (BUNDLED_SONGS), so both are refused.
 */
export function isGitHubLink(raw: string): boolean {
  return GITHUB_HOST.test(raw)
}

/**
 * An https URL (no userinfo, spaces, quotes, brackets, backslashes, control characters; not GitHub) or a bundled song
 * path.
 */
export function isMusicUrl(raw: string): boolean {
  if (raw.length > MAX_LENGTH || hasControlCharacter(raw)) return false
  return SONG_PATH.test(raw) || (HTTPS.test(raw) && !isGitHubLink(raw))
}

/** The world's music URL when it passes the rule (contract 3.2), else null. */
export function safeMusicUrl(raw: string | null | undefined): string | null {
  if (!raw || !isMusicUrl(raw)) return null
  if (SONG_PATH.test(raw)) return raw
  try {
    return new URL(raw).href
  } catch {
    return null
  }
}

/** Linear volume between `from` and `to`, `elapsed` ms into a `duration` ms ramp, clamped to [0, 1]. */
export function rampVolume(from: number, to: number, elapsed: number, duration: number): number {
  const t = duration <= 0 ? 1 : Math.min(1, Math.max(0, elapsed / duration))
  return Math.min(1, Math.max(0, from + (to - from) * t))
}

const FADE_STEP_MS = 50

/** Ramps `audio.volume` to `to` over `durationMs`; calls `done` at the end. Returns a cancel. */
export function fadeTo(audio: HTMLAudioElement, to: number, durationMs: number, done?: () => void): () => void {
  const from = audio.volume
  const start = Date.now()
  const id = window.setInterval(() => {
    const elapsed = Date.now() - start
    audio.volume = rampVolume(from, to, elapsed, durationMs)
    if (elapsed >= durationMs) {
      window.clearInterval(id)
      done?.()
    }
  }, FADE_STEP_MS)
  return () => window.clearInterval(id)
}

const muteListeners = new Set<() => void>()
// what was last asked for when storage refused it (private mode)
let unsavedMute: boolean | null = null

export function readMuted(): boolean {
  if (unsavedMute !== null) return unsavedMute
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

export function writeMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0')
    unsavedMute = null
  } catch {
    // storage blocked: the switch still works for this visit
    unsavedMute = muted
  }
  for (const listener of muteListeners) listener()
}

/** For useSyncExternalStore: told whenever any control here flips the mute. */
export function subscribeMuted(listener: () => void): () => void {
  muteListeners.add(listener)
  return () => muteListeners.delete(listener)
}
