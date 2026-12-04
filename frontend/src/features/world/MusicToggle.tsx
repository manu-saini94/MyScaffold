import { useSyncExternalStore } from 'react'
import { musicStatus, subscribeMusic, toggleMusic } from './worldMusic'
import styles from './World.module.scss'

function Control({ status }: { status: ReturnType<typeof musicStatus> }) {
  if (status === 'off' || status === 'unavailable') return null
  if (status === 'blocked') {
    return (
      <button type="button" className={`${styles.music} ${styles.musicAsk}`} onClick={toggleMusic}>
        Tap for music ♪
      </button>
    )
  }
  return (
    <button type="button" className={styles.music} onClick={toggleMusic} aria-label="Mute music" aria-pressed={status === 'muted'}>
      <span aria-hidden="true">♪</span>
    </button>
  )
}

/**
 * Floating ♪ switch in the world bar. Hidden when there is nothing to play; asks for a tap when autoplay was refused;
 * a quiet note when the song could not be loaded. The note's live region stays mounted (empty, visually hidden) so a
 * screen reader announces the text when it appears.
 */
export function MusicToggle() {
  const status = useSyncExternalStore(subscribeMusic, musicStatus, musicStatus)
  const unavailable = status === 'unavailable'
  return (
    <>
      <Control status={status} />
      <span
        className={unavailable ? `${styles.music} ${styles.musicUnavailable}` : styles.srOnly}
        role="status"
        title={unavailable ? "This chapter's song could not be loaded" : undefined}
      >
        {unavailable && (
          <>
            <span aria-hidden="true">♪</span> Song unavailable
          </>
        )}
      </span>
    </>
  )
}
