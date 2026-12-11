import { useId, useSyncExternalStore } from 'react'
import { SOUND_IDS, SOUND_LABELS, playSound, unlockAudio } from '../../components/SoundEffects/soundEngine'
import { readMuted, subscribeMuted } from '../../services/music'
import { Field } from './ui'
import styles from './Admin.module.scss'

interface Sounds {
  hoverSound: string
  clickSound: string
  soundVolume: number
}

interface SoundSettingsProps {
  value: Sounds
  errors: Record<string, string>
  onChange: (patch: Partial<Sounds>) => void
}

const CHOICES = [
  ['hoverSound', 'Hover sound', 'Preview hover sound'],
  ['clickSound', 'Click sound', 'Preview click sound'],
] as const

/** The sounds the public pages make, each with a button to hear it at the chosen volume before saving. */
export function SoundSettings({ value, errors, onChange }: SoundSettingsProps) {
  const muted = useSyncExternalStore(subscribeMuted, readMuted, readMuted)
  const titleId = useId()
  const preview = (id: string) => {
    unlockAudio()
    playSound(id, value.soundVolume)
  }
  return (
    <section className={`${styles.field} ${styles.wide}`} aria-labelledby={titleId}>
      <span id={titleId}>Interface sounds</span>
      <div className={styles.formGrid}>
        {CHOICES.map(([key, label, previewLabel]) => (
          <Field key={key} label={label} error={errors[key]}>
            {(p) => (
              <div className={styles.row}>
                <select {...p} value={value[key]} onChange={(e) => onChange({ [key]: e.target.value })}>
                  {SOUND_IDS.map((id) => (
                    <option key={id} value={id}>
                      {SOUND_LABELS[id]}
                    </option>
                  ))}
                </select>
                <button type="button" className={styles.btnGhost} aria-label={previewLabel} disabled={value[key] === 'off'} onClick={() => preview(value[key])}>
                  Preview
                </button>
              </div>
            )}
          </Field>
        ))}
        <Field label="Sound volume" error={errors.soundVolume} hint={`${value.soundVolume} of 100. 0 is silent.`} className={styles.wide}>
          {(p) => <input {...p} type="range" min={0} max={100} step={5} value={value.soundVolume} onChange={(e) => onChange({ soundVolume: Number(e.target.value) })} />}
        </Field>
      </div>
      {muted && <p className={styles.muted}>Sound is muted on this device, so previews are quiet. Unmute it from the home page.</p>}
    </section>
  )
}
