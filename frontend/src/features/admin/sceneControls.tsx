import type { ReactNode } from 'react'
import { alphaOf, hexOf, rgbOf } from '../scenes/theme/readableText'
import { Field } from './ui'
import styles from './Admin.module.scss'
import scenes from './Scenes.module.scss'
import own from './ChapterEditor.module.scss'

/** A schema colour (hex or rgb()) as the `#rrggbb` a native colour input needs; alpha is the JSON's business. */
export function inputHex(colour: string | undefined): string {
  try {
    return colour ? hexOf(rgbOf(colour)) : '#000000'
  } catch {
    return '#000000'
  }
}

interface ColourProps {
  label: string
  value: string | undefined
  error?: string
  onChange: (hex: string) => void
}

/** `hex` (#rrggbb, from a colour input) with the alpha of `previous` carried over as #rrggbbaa. */
export function withAlphaOf(hex: string, previous: string | undefined): string {
  const alpha = previous ? alphaOf(previous) : 1
  return alpha < 1 ? `${hex}${Math.round(alpha * 255).toString(16).padStart(2, '0')}` : hex
}

/**
 * A native colour picker with its value spelled out (the text a screen reader and a careful eye can check). The
 * picker has no alpha: a translucent colour keeps its transparency when a new colour is picked, and says so.
 */
export function ColourField({ label, value, error, onChange }: ColourProps) {
  const translucent = !!value && alphaOf(value) < 1
  return (
    <Field label={label} error={error} hint={translucent ? 'Has transparency (kept); change it in Advanced JSON.' : undefined}>
      {(p) => (
        <span className={styles.row}>
          <input {...p} type="color" className={own.colour} value={inputHex(value)} onChange={(e) => onChange(withAlphaOf(e.target.value, value))} />
          <code className={styles.muted}>{value}</code>
        </span>
      )}
    </Field>
  )
}

interface RangeProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  error?: string
  hint?: string
  onChange: (value: number) => void
}

/** A slider with its number shown and announced. */
export function RangeField({ label, value, min, max, step, error, hint, onChange }: RangeProps) {
  const shown = Number.isInteger(step) ? String(value) : value.toFixed(2)
  return (
    <Field label={`${label}: ${shown}`} error={error} hint={hint}>
      {(p) => (
        <input
          {...p}
          className={own.control}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-valuetext={shown}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      )}
    </Field>
  )
}

interface SelectProps<T extends string> {
  label: string
  value: T | ''
  options: readonly T[]
  /** The empty choice ("Default", "None"); without it the select always holds an option. */
  empty?: string
  error?: string
  hint?: string
  describe?: (option: T) => string
  onChange: (value: T | '') => void
}

export function SelectField<T extends string>({ label, value, options, empty, error, hint, describe, onChange }: SelectProps<T>) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(p) => (
        <select {...p} className={own.control} value={value} onChange={(e) => onChange(e.target.value as T | '')}>
          {empty !== undefined && <option value="">{empty}</option>}
          {options.map((o) => (
            <option key={o} value={o}>
              {describe ? describe(o) : o}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}

/** A titled group of fields. `disabled` (the JSON has errors) holds every control inside still. */
export function Section({ title, disabled, children }: { title: string; disabled?: boolean; children: ReactNode }) {
  return (
    <fieldset className={`${styles.panel} ${scenes.section}`} disabled={disabled}>
      <legend className={scenes.sectionTitle}>{title}</legend>
      {children}
    </fieldset>
  )
}

/** The server's field errors on the definition (`definition.params.zoom: ...`), listed under the form. */
export function DefinitionErrors({ errors }: { errors: Record<string, string> }) {
  const list = Object.entries(errors).filter(([field]) => field.startsWith('definition'))
  if (list.length === 0) return null
  return (
    <ul className={styles.alert}>
      {list.map(([field, message]) => (
        <li key={field}>
          <code>{field}</code>: {message}
        </li>
      ))}
    </ul>
  )
}
