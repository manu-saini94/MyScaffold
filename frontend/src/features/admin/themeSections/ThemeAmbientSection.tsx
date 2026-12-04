import { useState } from 'react'
import { OVERLAY_FX, OVERLAYS_MAX, SCENE_AMBIENT_IDS } from '../../scenes/theme/schema'
import { ColourField, RangeField, Section, SelectField } from '../sceneControls'
import { MODES, modeName, type ThemeSectionProps } from './ThemePaletteSection'
import styles from '../Admin.module.scss'
import scenes from '../Scenes.module.scss'

type ParamValue = number | boolean | string

/** The params the ambient layers read, with their ranges (features/scenes/ambient); flags are on/off. */
export const AMBIENT_PARAMS: Readonly<Record<string, { min: number; max: number; step: number } | 'flag'>> = {
  wind: { min: -1, max: 1, step: 0.05 },
  skyBlend: { min: 0, max: 1, step: 0.05 },
  mist: { min: 0, max: 1, step: 0.05 },
  flicker: { min: 0, max: 1, step: 0.05 },
  condensation: { min: 0, max: 1, step: 0.05 },
  depthLayers: { min: 1, max: 5, step: 1 },
  gusts: 'flag',
  glowPulse: 'flag',
  shimmer: 'flag',
  twinkle: 'flag',
  origami: 'flag',
  scratches: 'flag',
  waxSeal: 'flag',
  runeRing: 'flag',
}
const PARAM_NAMES = Object.keys(AMBIENT_PARAMS)

function ParamRow({ name, value, set }: { name: string; value: ParamValue; set: (v: ParamValue | undefined) => void }) {
  const spec = AMBIENT_PARAMS[name]
  const remove = (
    <button type="button" className={styles.btnGhost} onClick={() => set(undefined)}>
      Remove {name}
    </button>
  )
  if (typeof value === 'boolean')
    return (
      <div className={scenes.listRow}>
        <label className={styles.check}>
          <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} /> {name}
        </label>
        {remove}
      </div>
    )
  if (typeof value === 'number') {
    const range = spec && spec !== 'flag' ? spec : { min: Math.min(0, value), max: Math.max(1, value), step: 0.05 }
    return (
      <div className={scenes.listRow}>
        <RangeField label={name} value={value} {...range} onChange={set} />
        {remove}
      </div>
    )
  }
  // short plain text: shown, edited through the JSON (the schema bounds it)
  return (
    <div className={scenes.listRow}>
      <span>
        {name}: <code>{value}</code>
      </span>
      {remove}
    </div>
  )
}

/** The ambient layer and its knobs, and the overlay effects with an intensity each. */
export function ThemeAmbientSection({ draft, disabled }: ThemeSectionProps) {
  const { ambient, overlays, palette } = draft.value
  const params = ambient.params ?? {}
  const free = PARAM_NAMES.filter((n) => !(n in params))
  const [adding, setAdding] = useState('')
  const setParam = (name: string, v: ParamValue | undefined) => {
    const next = { ...params }
    if (v === undefined) delete next[name]
    else next[name] = v
    draft.edit(['ambient', 'params'], Object.keys(next).length > 0 ? next : null)
  }
  const fx = new Map(overlays.map((o) => [o.fx, o.intensity]))
  const toggle = (id: (typeof OVERLAY_FX)[number], on: boolean) =>
    draft.edit(['overlays'], on ? [...overlays, { fx: id, intensity: 0.3 }] : overlays.filter((o) => o.fx !== id))

  return (
    <>
      <Section title="Ambient layer" disabled={disabled}>
        <SelectField label="Ambient layer" value={ambient.layer} options={SCENE_AMBIENT_IDS} onChange={(v) => v && draft.edit(['ambient', 'layer'], v)} />
        <RangeField label="Density" value={ambient.density} min={0} max={1} step={0.05} hint="0.5 is the layer's normal." onChange={(v) => draft.edit(['ambient', 'density'], v)} />
        <RangeField label="Speed" value={ambient.speed} min={0} max={3} step={0.1} hint="1 is normal, 0 holds still." onChange={(v) => draft.edit(['ambient', 'speed'], v)} />
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={!!ambient.color}
            onChange={(e) => draft.edit(['ambient', 'color'], e.target.checked ? { light: palette.light.glow, dark: palette.dark.glow } : null)}
          />
          Own ambient colour (else the palette glow)
        </label>
        {ambient.color && (
          <div className={scenes.modes}>
            {MODES.map((mode) => (
              <ColourField key={mode} label={`${modeName(mode)} ambient colour`} value={ambient.color![mode]} onChange={(hex) => draft.edit(['ambient', 'color', mode], hex)} />
            ))}
          </div>
        )}
        <div className={scenes.list} role="group" aria-label="Ambient params">
          {Object.entries(params).map(([name, value]) => (
            <ParamRow key={name} name={name} value={value} set={(v) => setParam(name, v)} />
          ))}
          {free.length > 0 && (
            <div className={scenes.listRow}>
              <SelectField label="Add a param" value={adding} options={free} empty="Choose..." onChange={setAdding} />
              <button
                type="button"
                className={styles.btnGhost}
                disabled={!adding}
                onClick={() => {
                  const spec = AMBIENT_PARAMS[adding]!
                  setParam(adding, spec === 'flag' ? true : spec.min < 0 ? 0 : spec.min)
                  setAdding('')
                }}
              >
                Add
              </button>
            </div>
          )}
        </div>
      </Section>
      <Section title="Overlays" disabled={disabled}>
        {draft.fieldErrors.overlays && <p className={styles.fieldError}>{draft.fieldErrors.overlays}</p>}
        <div className={scenes.list}>
          {OVERLAY_FX.map((id) => {
            const on = fx.has(id)
            const index = overlays.findIndex((o) => o.fx === id)
            return (
              <div key={id} className={scenes.listRow}>
                <label className={styles.check}>
                  <input type="checkbox" checked={on} disabled={!on && overlays.length >= OVERLAYS_MAX} onChange={(e) => toggle(id, e.target.checked)} />
                  {id}
                </label>
                {on && (
                  <RangeField label={`${id} intensity`} value={fx.get(id)!} min={0} max={1} step={0.05} onChange={(v) => draft.edit(['overlays', index, 'intensity'], v)} />
                )}
              </div>
            )
          })}
        </div>
      </Section>
    </>
  )
}
