import { useState } from 'react'
import { mediaUrl } from '../../../services/media'
import { useThemeLayers } from '../../theme/useThemeLayers'
import { WALLPAPERS } from '../../scenes/wallpapers/catalog'
import { FramePicker } from '../../scenes/wallpapers/FramePicker'
import { BACKGROUND_TYPES, GRADIENT_KINDS, type ThemeDefinition } from '../../scenes/theme/schema'
import { MediaGrid, PickTile } from '../MediaGrid'
import { AdminWallpaperPicker } from '../VideoWallpapers'
import { ColourField, RangeField, Section, SelectField } from '../sceneControls'
import { Field } from '../ui'
import { MODES, modeName, type ThemeSectionProps } from './ThemePaletteSection'
import styles from '../Admin.module.scss'
import scenes from '../Scenes.module.scss'

type Background = ThemeDefinition['background']
type Gradient = Extract<Background, { type: 'gradient' }>['value']['light']
type Mode = (typeof MODES)[number]

const STOPS_MIN = 2
const STOPS_MAX = 8

/** A starting value when the type changes: built from the palette, so the look stays close to what it was. */
export function backgroundFor(type: Background['type'], theme: ThemeDefinition): Background {
  const p = theme.palette
  if (type === 'solid') return { type, value: { light: p.light.bg, dark: p.dark.bg } }
  if (type === 'image') return { type, value: { light: '', dark: '' } }
  // two that read well together: the landing page's roses by day, jasmine and fireflies by night
  if (type === 'live') return { type, value: { light: 'rose-garden', dark: 'jasmine-night' } }
  const gradient = (mode: Mode): Gradient => ({
    kind: 'linear',
    angle: 160,
    stops: [
      { color: p[mode].bg, at: 0 },
      { color: p[mode].bgAlt, at: 100 },
    ],
  })
  return { type: 'gradient', value: { light: gradient('light'), dark: gradient('dark') }, animateGradient: false }
}

const TYPE_NAMES: Readonly<Record<Background['type'], string>> = {
  gradient: 'Gradient',
  image: 'Photo',
  solid: 'Solid colour',
  live: 'Live wallpaper',
}

function GradientFields({ draft, mode, gradient }: ThemeSectionProps & { mode: Mode; gradient: Gradient }) {
  const at = ['background', 'value', mode] as const
  const err = (path: string) => draft.fieldErrors[`background.value.${mode}.${path}`]
  return (
    <div className={scenes.list} role="group" aria-label={`${modeName(mode)} gradient`}>
      <SelectField label={`${modeName(mode)} gradient kind`} value={gradient.kind} options={GRADIENT_KINDS} onChange={(v) => draft.edit([...at, 'kind'], v)} />
      <RangeField label={`${modeName(mode)} angle`} value={gradient.angle} min={0} max={360} step={5} error={err('angle')} onChange={(v) => draft.edit([...at, 'angle'], v)} />
      {gradient.stops.map((stop, i) => (
        <div key={i} className={scenes.listRow}>
          <ColourField label={`${modeName(mode)} stop ${i + 1}`} value={stop.color} error={err(`stops.${i}.color`)} onChange={(hex) => draft.edit([...at, 'stops', i, 'color'], hex)} />
          <RangeField label={`Stop ${i + 1} at %`} value={stop.at} min={0} max={100} step={1} error={err(`stops.${i}.at`)} onChange={(v) => draft.edit([...at, 'stops', i, 'at'], v)} />
          <button
            type="button"
            className={styles.btnGhost}
            disabled={gradient.stops.length <= STOPS_MIN}
            onClick={() => draft.edit([...at, 'stops'], gradient.stops.filter((_, j) => j !== i))}
          >
            Remove stop {i + 1}
          </button>
        </div>
      ))}
      <p>
        <button
          type="button"
          className={styles.btnGhost}
          disabled={gradient.stops.length >= STOPS_MAX}
          onClick={() => draft.edit([...at, 'stops'], [...gradient.stops, { ...gradient.stops[gradient.stops.length - 1]!, at: 100 }])}
        >
          Add a {modeName(mode).toLowerCase()} stop
        </button>
      </p>
    </div>
  )
}

/** A background photo from the library, by id (served by our own /api/media: never a URL). */
function ImageField({ draft, mode, mediaId }: ThemeSectionProps & { mode: Mode; mediaId: string }) {
  const [picking, setPicking] = useState(false)
  const error = draft.fieldErrors[`background.value.${mode}`]
  return (
    <Field label={`${modeName(mode)} photo`} error={error && !mediaId ? 'Choose a photo from the library.' : error}>
      {(p) => (
        <div className={scenes.list}>
          {mediaId ? (
            <img className={`${styles.thumb} ${scenes.whole}`} src={mediaUrl(mediaId, 'thumb')} alt={`${modeName(mode)} background`} width={80} height={80} />
          ) : (
            <span className={styles.muted}>No photo yet.</span>
          )}
          <button {...p} type="button" className={styles.btnGhost} aria-expanded={picking} onClick={() => setPicking(!picking)}>
            {picking ? 'Close library' : `Choose the ${modeName(mode).toLowerCase()} photo`}
          </button>
          {picking && (
            <MediaGrid
              renderItem={(m) => (
                <PickTile
                  media={m}
                  selected={mediaId === m.id}
                  onPick={(picked) => {
                    draft.edit(['background', 'value', mode], picked.id)
                    setPicking(false)
                  }}
                />
              )}
            />
          )}
        </div>
      )}
    </Field>
  )
}

/** The theme's 4-edge frame: over any background, or none (the field is then left out of the definition). */
function FrameField({ draft }: ThemeSectionProps) {
  const [picking, setPicking] = useState(false)
  const { mode } = useThemeLayers()
  const frame = draft.value.frame
  return (
    <details className={styles.picker} onToggle={(e) => setPicking(e.currentTarget.open)}>
      <summary>
        Frame: {frame ? WALLPAPERS[frame].label : 'none'}
        <span className={styles.muted}> (a drawn border on all four edges; a chapter may pick its own)</span>
      </summary>
      {picking && (
        <FramePicker label="Theme frame" mode={mode} value={frame ?? ''} noneLabel="No frame" onChange={(id) => draft.edit(['frame'], id || undefined)} />
      )}
    </details>
  )
}

/**
 * The page behind the chapter, for each mode: a solid colour, a gradient (it may drift), a library photo, one of the
 * app's live wallpapers or one of the admin's uploaded videos (docs/wallpapers.md).
 */
export function ThemeBackgroundSection(props: ThemeSectionProps) {
  const { draft, disabled } = props
  const bg = draft.value.background
  return (
    <Section title="Background" disabled={disabled}>
      <SelectField
        label="Background type"
        value={bg.type}
        options={BACKGROUND_TYPES}
        describe={(type) => TYPE_NAMES[type]}
        onChange={(type) => type && type !== bg.type && draft.edit(['background'], backgroundFor(type, draft.value))}
      />
      <div className={scenes.modes}>
        {MODES.map((mode) => {
          if (bg.type === 'solid')
            return (
              <ColourField
                key={mode}
                label={`${modeName(mode)} background`}
                value={bg.value[mode]}
                error={draft.fieldErrors[`background.value.${mode}`]}
                onChange={(hex) => draft.edit(['background', 'value', mode], hex)}
              />
            )
          if (bg.type === 'image') return <ImageField key={mode} {...props} mode={mode} mediaId={bg.value[mode]} />
          if (bg.type === 'live')
            return (
              <AdminWallpaperPicker
                key={mode}
                label={`${modeName(mode)} wallpaper`}
                mode={mode}
                value={bg.value[mode]}
                onChange={(id) => id && draft.edit(['background', 'value', mode], id)}
              />
            )
          return <GradientFields key={mode} {...props} mode={mode} gradient={bg.value[mode]} />
        })}
      </div>
      {bg.type === 'live' && (
        <p className={styles.muted}>
          A live wallpaper brings its own border and falling layer (a video has neither), so the ambient layer below is
          not drawn with it, unless you let particles fall over a video. A frame chosen here takes the place of its
          border. Its colours count in the contrast check.
        </p>
      )}
      {bg.type === 'gradient' && (
        <label className={styles.check}>
          <input type="checkbox" checked={!!bg.animateGradient} onChange={(e) => draft.edit(['background', 'animateGradient'], e.target.checked)} />
          Let the gradient drift slowly
        </label>
      )}
      <FrameField {...props} />
      <label className={styles.check}>
        <input type="checkbox" checked={!!draft.value.videoParticles} onChange={(e) => draft.edit(['videoParticles'], e.target.checked || undefined)} />
        Let particles fall over a video wallpaper (this theme's own, or rose petals)
      </label>
    </Section>
  )
}
