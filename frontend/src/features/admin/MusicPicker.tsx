import { useState } from 'react'
import { BUNDLED_SONGS } from '../../services/music'
import { Field } from './ui'

const LINK = 'link'
const isBundled = (url: string) => BUNDLED_SONGS.some((song) => song.path === url)

/**
 * A chapter's music: one of the songs bundled with the app (frontend/mp3/, served from /assets/music/), or, on
 * request, an https link straight to an audio file. Both write the one `musicUrl` value.
 */
export function MusicPicker({ value, error, onChange }: { value: string; error?: string; onChange: (url: string) => void }) {
  const [linking, setLinking] = useState(() => value.trim() !== '' && !isBundled(value.trim()))
  const choice = isBundled(value.trim()) ? value.trim() : linking ? LINK : ''

  const choose = (next: string) => {
    setLinking(next === LINK)
    onChange(next === LINK ? (isBundled(value.trim()) ? '' : value) : next)
  }

  return (
    <>
      <Field
        label="Music"
        error={linking ? undefined : error}
        hint={
          BUNDLED_SONGS.length === 0
            ? 'No songs are bundled yet: add mp3 files to frontend/mp3/ and restart the app.'
            : 'Plays on a loop while this chapter is open.'
        }
      >
        {(p) => (
          <select {...p} value={choice} onChange={(e) => choose(e.target.value)}>
            <option value="">No music</option>
            {BUNDLED_SONGS.map((song) => (
              <option key={song.path} value={song.path}>
                {song.label}
              </option>
            ))}
            <option value={LINK}>Another link (https)</option>
          </select>
        )}
      </Field>
      {linking && (
        <Field
          label="Music link"
          error={error}
          hint="An https:// link straight to an audio file (mp3, m4a, ogg). A github.com/…/blob/… page is not an audio file."
        >
          {(p) => <input {...p} type="text" inputMode="url" value={value} onChange={(e) => onChange(e.target.value)} />}
        </Field>
      )}
    </>
  )
}
