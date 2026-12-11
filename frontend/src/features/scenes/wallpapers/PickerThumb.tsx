import { useRef, type ReactNode } from 'react'
import { useLiveSlot, useNearScreen, type SlotPool } from '../preview/liveSlots'
import styles from './WallpaperPicker.module.scss'

/**
 * A picker tile's miniature: a full-screen layer drawn at four times the tile and scaled down, decorative. It builds
 * only near the screen and moves only while it holds a slot of the admin's shared pool (preview/liveSlots.ts,
 * LIVE_THUMB_CAP), so a page of pickers never animates more than the cap; the others hold one still frame.
 */
export function PickerThumb({ pool, children }: { pool?: SlotPool; children: (live: boolean) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const near = useNearScreen(ref)
  const live = useLiveSlot(ref, pool)
  return (
    <div ref={ref} className={styles.thumb} data-wallpaper-thumb="" aria-hidden="true" inert>
      {(near || live) && <div className={styles.thumbInner}>{children(live)}</div>}
    </div>
  )
}
