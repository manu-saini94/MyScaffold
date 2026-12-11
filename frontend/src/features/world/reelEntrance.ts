import type { ClipTransition } from '../../types/api'
import styles from './reel.module.scss'

/** The class that brings a video in; none for a straight cut. */
export function entranceClass(transition: ClipTransition): string | undefined {
  const byTransition: Record<ClipTransition, string | undefined> = {
    CUT: undefined,
    FADE: styles.fade,
    SLIDE: styles.slide,
    ZOOM: styles.zoom,
    WIPE: styles.wipe,
  }
  return byTransition[transition]
}
