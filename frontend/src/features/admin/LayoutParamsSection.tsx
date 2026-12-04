import { useMemo } from 'react'
import { SCENE_LAYOUTS } from '../scenes/layouts/registry'
import type { LayoutDefinition, LayoutParams } from '../scenes/layouts/schema'
import { paramControls, type ParamControl } from './layoutParamsModel'
import { RangeField, Section, SelectField } from './sceneControls'
import type { SceneDraft } from './sceneDraft'
import { Field } from './ui'
import styles from './Admin.module.scss'
import scenes from './Scenes.module.scss'

interface Props {
  draft: SceneDraft<LayoutDefinition>
  disabled: boolean
}

type Value = number | boolean | string

/** A value to start from when a param is switched on: the layout's default, else a value within the schema. */
function startValue(control: ParamControl, defaults: LayoutParams): Value {
  const preset = defaults[control.key]
  if (preset !== undefined) return preset as Value
  if (control.kind === 'number') return control.min
  if (control.kind === 'choice') return control.options[0] ?? ''
  if (control.kind === 'flag') return true
  return ''
}

function Control({ control, value, error, set }: { control: ParamControl; value: Value | undefined; error?: string; set: (v: Value) => void }) {
  const off = value === undefined
  switch (control.kind) {
    case 'number':
      return (
        <fieldset disabled={off} className={scenes.bare}>
          <RangeField label={control.key} value={typeof value === 'number' ? value : control.min} min={control.min} max={control.max} step={control.step} error={error} onChange={set} />
        </fieldset>
      )
    case 'choice':
      return (
        <fieldset disabled={off} className={scenes.bare}>
          <SelectField label={control.key} value={typeof value === 'string' ? value : ''} options={control.options} error={error} onChange={(v) => v && set(v)} />
        </fieldset>
      )
    case 'flag':
      return (
        <label className={styles.check}>
          <input type="checkbox" disabled={off} checked={value === true} onChange={(e) => set(e.target.checked)} /> {control.key} on
        </label>
      )
    default:
      return (
        <Field label={control.key} error={error}>
          {(p) => <input {...p} type="text" disabled={off} value={typeof value === 'string' ? value : ''} onChange={(e) => set(e.target.value)} />}
        </Field>
      )
  }
}

/**
 * The layout's params, one row per key its zod schema types (layoutParamsModel.ts): "Set" switches a key on (off means
 * the layout's default), and the control keeps it within the schema's bounds and choices.
 */
export function LayoutParamsSection({ draft, disabled }: Props) {
  const entry = SCENE_LAYOUTS[draft.value.layout]
  const controls = useMemo(() => (entry ? paramControls(entry.paramsSchema) : []), [entry])
  const params = (draft.value.params ?? {}) as Record<string, Value>
  const setParam = (key: string, value: Value | undefined) => {
    const next = { ...params }
    if (value === undefined) delete next[key]
    else next[key] = value
    draft.edit(['params'], Object.keys(next).length > 0 ? next : null)
  }
  return (
    <Section title="Params" disabled={disabled}>
      {draft.fieldErrors.params && <p className={styles.fieldError}>{draft.fieldErrors.params}</p>}
      <div className={scenes.list}>
        {controls.map((c) => {
          const value = params[c.key]
          const preset = entry?.defaults[c.key]
          return (
            <div key={c.key} className={scenes.listRow}>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  aria-label={`Set ${c.key}`}
                  checked={value !== undefined}
                  onChange={(e) => setParam(c.key, e.target.checked ? startValue(c, entry?.defaults ?? {}) : undefined)}
                />
                <span aria-hidden="true">Set</span>
              </label>
              <Control control={c} value={value} error={draft.fieldErrors[`params.${c.key}`]} set={(v) => setParam(c.key, v)} />
              {value === undefined && <span className={styles.muted}>Default: {preset === undefined ? 'the layout decides' : String(preset)}</span>}
            </div>
          )
        })}
      </div>
    </Section>
  )
}
