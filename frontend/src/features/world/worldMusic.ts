import { MUSIC_VOLUME, fadeTo, readMuted, writeMuted } from '../../services/music'

/**
 * The one music player of the world view. It lives at module level, so a world that hands over to another (a chapter
 * change on the chapter stage, or a world closed and another opened) with the same track keeps it playing without a gap.
 * A different track crossfades; closing fades out, pauses and releases the element.
 */

export const WORLD_FADE_MS = 1200

/**
 * `off`: nothing to play. `blocked`: the browser refused autoplay, a tap starts it. `unavailable`: the song failed to
 * load (missing file, unsupported format); the toggle says so instead of vanishing.
 */
export type MusicStatus = 'off' | 'playing' | 'blocked' | 'muted' | 'unavailable'

interface Track {
  url: string
  audio: HTMLAudioElement
  /** The level it fades in to: MUSIC_VOLUME for a world's song, a theme can ask for less. */
  volume: number
  cancelFade: () => void
}

const noop = () => undefined

let active: Track | null = null
let owner: symbol | null = null
const leaving = new Set<Track>()
/** How many players (a video with sound) are asking the music to wait. */
let holds = 0
let status: MusicStatus = 'off'
const listeners = new Set<() => void>()

function setStatus(next: MusicStatus) {
  if (status === next) return
  status = next
  for (const listener of listeners) listener()
}

export function subscribeMusic(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function musicStatus(): MusicStatus {
  return status
}

const tabHidden = () => document.visibilityState === 'hidden'

function releaseTrack(track: Track) {
  track.cancelFade()
  leaving.delete(track)
  track.audio.pause()
  track.audio.removeAttribute('src')
  track.audio.load()
}

function fadeIn(track: Track, reduced: boolean) {
  track.cancelFade()
  track.cancelFade = noop
  if (reduced) track.audio.volume = track.volume
  else track.cancelFade = fadeTo(track.audio, track.volume, WORLD_FADE_MS)
}

function fadeOut(track: Track, reduced: boolean) {
  track.cancelFade()
  track.cancelFade = noop
  leaving.add(track)
  if (reduced) releaseTrack(track)
  else track.cancelFade = fadeTo(track.audio, 0, WORLD_FADE_MS, () => releaseTrack(track))
}

/** Plays unless muted (shared with story mode) or the tab is hidden (it starts when the tab returns). */
function tryPlay(track: Track) {
  if (readMuted()) {
    setStatus('muted')
    return
  }
  setStatus('playing')
  if (tabHidden() || holds > 0) return
  track.audio.play()?.catch((error: unknown) => {
    if (active !== track || status !== 'playing') return
    // NotAllowedError: no user gesture yet (deep link). Anything else (missing or unsupported file) is unavailable.
    setStatus(error instanceof DOMException && error.name === 'NotAllowedError' ? 'blocked' : 'unavailable')
  })
}

/**
 * The world shown by `who` wants `url` (null: silence). The same URL as the current track keeps it going, taking on
 * the new `volume` and `loop`. Both default to a world song's (a chapter theme's song may set its own).
 */
export function claimMusic(who: symbol, url: string | null, reduced: boolean, volume = MUSIC_VOLUME, loop = true): void {
  owner = who
  if (active && active.url === url) {
    active.audio.loop = loop
    if (active.volume !== volume) {
      active.volume = volume
      fadeIn(active, reduced)
    }
    return
  }
  if (active) fadeOut(active, reduced)
  active = null
  if (!url) {
    setStatus('off')
    return
  }
  const revived = [...leaving].find((t) => t.url === url)
  if (revived) {
    leaving.delete(revived)
    revived.volume = volume
    revived.audio.loop = loop
    active = revived
    fadeIn(revived, reduced)
    if (revived.audio.paused) tryPlay(revived)
    else setStatus('playing')
    return
  }
  const audio = new Audio(url)
  audio.loop = loop
  audio.volume = 0
  const track: Track = { url, audio, volume, cancelFade: noop }
  // a 404 or an unplayable file; a track already let go (src removed) is no longer ours to report
  audio.addEventListener('error', () => {
    if (active === track) setStatus('unavailable')
  })
  active = track
  fadeIn(active, reduced)
  tryPlay(active)
}

/** The world shown by `who` closed. A no-op when another world has claimed the music since. */
export function releaseMusic(who: symbol, reduced: boolean): void {
  if (owner !== who) return
  owner = null
  if (active) fadeOut(active, reduced)
  active = null
  setStatus('off')
}

/** The toggle (a user gesture): mutes while playing, otherwise unmutes and plays. Remembered for story mode too. */
export function toggleMusic(): void {
  if (!active || status === 'unavailable') return
  if (status === 'playing') {
    writeMuted(true)
    active.audio.pause()
    setStatus('muted')
    return
  }
  writeMuted(false)
  tryPlay(active)
}

/**
 * Pauses the chapter's music while something else has the sound; the returned function lets it carry on. A song that
 * arrives meanwhile waits too. Muting and the toggle behave as before.
 */
export function holdMusic(): () => void {
  holds += 1
  for (const track of [...leaving]) releaseTrack(track)
  active?.audio.pause()
  let released = false
  return () => {
    if (released) return
    released = true
    holds -= 1
    if (holds === 0 && active && status === 'playing') tryPlay(active)
  }
}

/** Pauses everything while the tab is hidden; resumes the current track on return unless muted or blocked. */
export function syncMusicVisibility(): void {
  if (tabHidden()) {
    for (const track of [...leaving]) releaseTrack(track)
    active?.audio.pause()
  } else if (active && status === 'playing') {
    tryPlay(active)
  }
}
