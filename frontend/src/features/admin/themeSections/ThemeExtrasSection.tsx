import { BUNDLED_SONGS } from '../../../services/music'
import {
  CURSOR_IDS,
  FONT_IDS,
  MOTION_LEVELS,
  SCENE_TRANSITION_IDS,
  TRANSITION_MS_MAX,
  TRANSITION_MS_MIN,
} from '../../scenes/theme/schema'
import { transitionLabel } from '../../worlds/transitions/registry'
import { RangeField, Section, SelectField } from '../sceneControls'
import { Field } from '../ui'
import type { ThemeSectionProps } from './ThemePaletteSection'
import styles from '../Admin.module.scss'

const WEIGHTS = ['100', '200', '300', '400', '500', '600', '700', '800', '900'] as const

/**
 * The theme's song: only a song bundled with the app can be chosen (no free-text URL: no viewer request may reach a
 * third party). A song stored before that rule shows as is until replaced; the server refuses saving it again.
 */
function AudioFields({ draft }: ThemeSectionProps) {
  const audio = draft.value.audio
  const known = BUNDLED_SONGS.map((s) => s.path)
  const options = audio && !known.includes(audio.src) ? [...known, audio.src] : known
  const label = (path: string) => BUNDLED_SONGS.find((s) => s.path === path)?.label ?? path
  return (
    <>
      <SelectField
        label="Song"
        value={audio?.src ?? ''}
        options={options}
        empty="No song"
        describe={label}
        error={draft.fieldErrors['audio.src']}
        hint={BUNDLED_SONGS.length === 0 ? 'No songs are bundled yet: add mp3 files to frontend/mp3/ and restart the app.' : 'Plays when a chapter has no music of its own.'}
        onChange={(src) => draft.edit(['audio'], src ? { src, volume: audio?.volume ?? 0.7, loop: audio?.loop ?? true } : null)}
      />
      {audio && (
        <>
          <RangeField label="Song volume" value={audio.volume} min={0} max={1} step={0.05} onChange={(v) => draft.edit(['audio', 'volume'], v)} />
          <label className={styles.check}>
            <input type="checkbox" checked={audio.loop} onChange={(e) => draft.edit(['audio', 'loop'], e.target.checked)} /> Loop the song
          </label>
        </>
      )}
    </>
  )
}

/** Type, cursor, song and motion: the rest of the theme. */
export function ThemeExtrasSection(props: ThemeSectionProps) {
  const { draft, disabled } = props
  const d = draft.value
  const typography = d.typography ?? {}
  const setTypography = (key: 'accentFont' | 'headingWeight', value: unknown) => {
    const next = { ...typography, [key]: value }
    if (value === undefined) delete next[key]
    draft.edit(['typography'], Object.keys(next).length > 0 ? next : null)
  }
  return (
    <Section title="Type, cursor, song and motion" disabled={disabled}>
      <div className={styles.formGrid}>
        <SelectField
          label="Heading font"
          value={typography.accentFont ?? ''}
          options={FONT_IDS}
          empty="Site default"
          onChange={(v) => setTypography('accentFont', v || undefined)}
        />
        <SelectField
          label="Heading weight"
          value={typography.headingWeight ? (String(typography.headingWeight) as (typeof WEIGHTS)[number]) : ''}
          options={WEIGHTS}
          empty="Font default"
          onChange={(v) => setTypography('headingWeight', v ? Number(v) : undefined)}
        />
        <SelectField label="Cursor" value={d.cursor ?? ''} options={CURSOR_IDS} empty="Default" onChange={(v) => draft.edit(['cursor'], v || null)} />
        <SelectField label="Motion" value={d.motion} options={MOTION_LEVELS} hint="Low draws less on slow phones." onChange={(v) => v && draft.edit(['motion'], v)} />
        <SelectField
          label="Default transition"
          value={d.defaultTransition}
          options={SCENE_TRANSITION_IDS}
          describe={transitionLabel}
          hint="Used by chapters that choose none."
          onChange={(v) => v && draft.edit(['defaultTransition'], v)}
        />
        <Field
          label="Default transition length (ms)"
          error={draft.fieldErrors.defaultTransitionMs}
          hint={`${TRANSITION_MS_MIN} to ${TRANSITION_MS_MAX}. Empty uses the transition's own.`}
        >
          {(p) => (
            <input
              {...p}
              type="number"
              min={TRANSITION_MS_MIN}
              max={TRANSITION_MS_MAX}
              step={100}
              value={d.defaultTransitionMs ?? ''}
              onChange={(e) => draft.edit(['defaultTransitionMs'], e.target.value === '' ? null : Number(e.target.value))}
            />
          )}
        </Field>
        <AudioFields {...props} />
      </div>
    </Section>
  )
}
