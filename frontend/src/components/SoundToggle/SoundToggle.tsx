import { useSyncExternalStore } from 'react'
import { readMuted, subscribeMuted, writeMuted } from '../../services/music'
import styles from './SoundToggle.module.scss'

/** The one mute (music and interface sounds), reachable from the home. */
export function SoundToggle() {
  const muted = useSyncExternalStore(subscribeMuted, readMuted, readMuted)
  return (
    // silent itself: it would sound once on the way to mute and never on the way back
    <button
      type="button"
      className={styles.toggle}
      aria-label="Mute sound"
      aria-pressed={muted}
      title={muted ? 'Sound is off' : 'Sound is on'}
      data-sound="off"
      onClick={() => writeMuted(!muted)}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
        {muted ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />}
      </svg>
    </button>
  )
}
