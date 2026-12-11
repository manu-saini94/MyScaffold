import { useId } from 'react'
import type { Mode } from '../../../themes/registry'
import type { SlotPool } from '../preview/liveSlots'
import { NO_FRAME, WALLPAPER_IDS, WALLPAPERS, type FrameChoice } from './catalog'
import { FrameLayer } from './FrameLayer'
import { PickerThumb } from './PickerThumb'
import styles from './WallpaperPicker.module.scss'

interface FramePickerProps {
  label: string
  /** Which look the previews show. */
  mode: Mode
  value: FrameChoice | ''
  onChange: (id: FrameChoice | '') => void
  /** The unset tile. */
  noneLabel: string
  /** A chapter also offers "no frame at all" ('none'), which its theme cannot say. */
  offLabel?: string
  disabled?: boolean
  /** Tests pass their own; the admin shares one (LIVE_THUMB_CAP). */
  pool?: SlotPool
}

/** Unset, no frame (a chapter), or one of the fifteen drawn borders, as one group of radio tiles. */
export function FramePicker({ label, mode, value, onChange, noneLabel, offLabel, disabled, pool }: FramePickerProps) {
  const name = `frame-${useId()}`
  return (
    <fieldset className={styles.picker} disabled={disabled}>
      <legend className={styles.legend}>{label}</legend>
      <div className={styles.tiles}>
        <label className={`${styles.tile} ${styles.none}`}>
          <input type="radio" name={name} value="" checked={value === ''} onChange={() => onChange('')} />
          <span className={styles.name}>{noneLabel}</span>
        </label>
        {offLabel && (
          <label className={`${styles.tile} ${styles.none}`}>
            <input type="radio" name={name} value={NO_FRAME} checked={value === NO_FRAME} onChange={() => onChange(NO_FRAME)} />
            <span className={styles.name}>{offLabel}</span>
          </label>
        )}
        {WALLPAPER_IDS.map((id) => (
          <label key={id} className={styles.tile}>
            <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} />
            <PickerThumb pool={pool}>{(live) => <FrameLayer id={id} mode={mode} still={!live} />}</PickerThumb>
            <span className={styles.name}>{WALLPAPERS[id].label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
