/**
 * A theme's song, through the existing world music player (features/world/worldMusic.ts): the same mute switch, the
 * same crossfades, and the same autoplay handling (a refused play shows the "Tap for music" control; nothing starts
 * without the browser's consent). The chapter's own music ALWAYS wins: the theme's plays only when it has none.
 */
import { isSongPath, MUSIC_VOLUME, safeMusicUrl } from '../../../services/music'
import type { ThemeDefinition } from './schema'

export interface ChapterAudio {
  /** undefined: not known yet (leave the current track alone); null: silence. */
  url: string | null | undefined
  volume: number
  loop: boolean
}

/**
 * What the chapter plays: its own song when it has a usable one, else its theme's, else silence. The theme's volume
 * (0..1) scales the standard music level.
 */
export function resolveChapterAudio(musicUrl: string | null | undefined, theme: ThemeDefinition | null): ChapterAudio {
  const own = { url: musicUrl, volume: MUSIC_VOLUME, loop: true }
  if (musicUrl === undefined || safeMusicUrl(musicUrl)) return own
  const audio = theme?.audio
  // a theme only ever plays a song of our own (a stored external URL is never fetched)
  if (!audio || !isSongPath(audio.src)) return { ...own, url: null }
  return { url: audio.src, volume: MUSIC_VOLUME * audio.volume, loop: audio.loop }
}
