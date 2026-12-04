import { useId, useRef, type ReactNode } from 'react'
import type { Mode } from '../../../themes/registry'
import { useLiveSlot, useNearScreen, type SlotPool } from '../preview/liveSlots'
import { WALLPAPER_IDS, WALLPAPERS } from './catalog'
import { LiveWallpaper } from './LiveWallpaper'
import { videoRef, type WallpaperRef } from './videos'
import styles from './WallpaperPicker.module.scss'

/**
 * A wallpaper's miniature: the wallpaper drawn at four times the tile and scaled down, decorative. It builds only near
 * the screen and moves only while it holds a slot of the admin's shared pool (preview/liveSlots.ts, LIVE_THUMB_CAP),
 * so a page of pickers never animates more than the cap; the others hold one still frame.
 */
function WallpaperThumb({ id, mode, pool }: { id: WallpaperRef; mode: Mode; pool?: SlotPool }) {
  const ref = useRef<HTMLDivElement>(null)
  const near = useNearScreen(ref)
  const live = useLiveSlot(ref, pool)
  return (
    <div ref={ref} className={styles.thumb} data-wallpaper-thumb="" aria-hidden="true" inert>
      {(near || live) && (
        <div className={styles.thumbInner}>
          <LiveWallpaper id={id} mode={mode} still={!live} />
        </div>
      )}
    </div>
  )
}

/** An uploaded video as the picker offers it (the admin's list); only a ready one (poster and tones set) is offered. */
export interface PickerVideo {
  id: string
  name: string
  ready: boolean
}

interface WallpaperPickerProps {
  /** Names the group ("Light wallpaper", "Wallpaper"). */
  label: string
  /** Which look the previews show. */
  mode: Mode
  value: WallpaperRef | ''
  onChange: (id: WallpaperRef | '') => void
  /** The admin's uploaded videos: a "Your videos" group after the fifteen (left out when undefined). */
  videos?: readonly PickerVideo[]
  /** Shown in the "Your videos" group under its tiles: the admin's upload, rename and delete. */
  videoTools?: ReactNode
  /** Adds a first choice of no wallpaper, with this name. */
  noneLabel?: string
  disabled?: boolean
  /** Tests pass their own; the admin shares one (LIVE_THUMB_CAP). */
  pool?: SlotPool
}

/**
 * One of the fifteen live wallpapers, one of the admin's videos (or none), as one group of radio tiles, each with its
 * moving preview (a video's is its poster until it holds a live slot).
 */
export function WallpaperPicker(props: WallpaperPickerProps) {
  const { label, mode, value, onChange, noneLabel, disabled, pool, videos, videoTools } = props
  const name = `wallpaper-${useId()}`
  const ready = videos?.filter((v) => v.ready) ?? []
  return (
    <fieldset className={styles.picker} disabled={disabled}>
      <legend className={styles.legend}>{label}</legend>
      <div className={styles.tiles}>
        {noneLabel !== undefined && (
          <label className={`${styles.tile} ${styles.none}`}>
            <input type="radio" name={name} value="" checked={value === ''} onChange={() => onChange('')} />
            <span className={styles.name}>{noneLabel}</span>
          </label>
        )}
        {WALLPAPER_IDS.map((id) => (
          <label key={id} className={styles.tile}>
            <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} />
            <WallpaperThumb id={id} mode={mode} pool={pool} />
            <span className={styles.name}>{WALLPAPERS[id].label}</span>
          </label>
        ))}
      </div>
      {videos !== undefined && (
        <fieldset className={styles.videos}>
          <legend className={styles.legend}>Your videos</legend>
          {ready.length > 0 ? (
            <div className={styles.tiles}>
              {ready.map((v) => {
                const ref = videoRef(v.id)
                return (
                  <label key={v.id} className={styles.tile}>
                    <input type="radio" name={name} value={ref} checked={value === ref} onChange={() => onChange(ref)} />
                    <WallpaperThumb id={ref} mode={mode} pool={pool} />
                    <span className={styles.name}>{v.name}</span>
                  </label>
                )
              })}
            </div>
          ) : (
            <p className={styles.empty}>No videos to choose yet.</p>
          )}
          {videoTools}
        </fieldset>
      )}
    </fieldset>
  )
}
