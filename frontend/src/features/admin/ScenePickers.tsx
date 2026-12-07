import { useId } from 'react'
import { useListLayoutsQuery, useListThemesQuery } from '../../services/scenesApi'
import { LAYOUT_GROUPS, layoutHint, layoutLabel } from '../scenes/layouts/catalog'
import { legacyLayoutFor } from '../scenes/layouts/registry'
import { COLOR } from '../scenes/schemaShared'
import { LayoutThumb } from './LayoutThumb'
import { EASING_IDS, SCENE_TRANSITION_IDS, TRANSITION_MS_MAX, TRANSITION_MS_MIN } from '../scenes/theme/schema'
import { transitionLabel } from '../worlds/transitions/registry'
import { Field, ProblemAlert } from './ui'
import type { AdminLayout, AdminTheme } from './types'
import { RENDERED_LAYOUTS, type WorldDraft } from './worldForm'
import styles from './Admin.module.scss'
import own from './ChapterEditor.module.scss'

type SceneKey = 'themeId' | 'layoutId' | 'transitionIn' | 'transitionMs' | 'transitionEasing' | 'layout'

interface ScenePickersProps {
  draft: WorldDraft
  errors: Record<string, string>
  set: <K extends SceneKey>(key: K, value: WorldDraft[K]) => void
}

/** A palette colour for an inline swatch, only when it is one the schema allows (the server validated it already). */
const swatchColour = (value: string) => (COLOR.test(value) ? value : 'transparent')

/** A server field error under a picker; the picker's fieldset names it with aria-describedby. */
function PickerError({ id, error }: { id: string; error?: string }) {
  return error ? (
    <span id={id} className={styles.fieldError}>
      {error}
    </span>
  ) : null
}

/** The light and the dark look of a theme, side by side: page, accent and text. */
function Swatch({ theme }: { theme: AdminTheme }) {
  return (
    <span className={`${styles.swatch} ${own.themeThumb}`} aria-hidden="true">
      {(['light', 'dark'] as const).map((mode) => {
        const p = theme.definition.palette[mode]
        return (
          <span key={mode} className={styles.swatchHalf} style={{ background: swatchColour(p.bg) }}>
            <i style={{ background: swatchColour(p.accent) }} />
            <i style={{ background: swatchColour(p.text) }} />
          </span>
        )
      })}
    </span>
  )
}

function ThemePicker({ draft, errors, set }: ScenePickersProps) {
  const { data: themes = [], isLoading, error } = useListThemesQuery()
  const current = themes.find((t) => t.id === draft.themeId)
  const errorId = useId()
  return (
    <>
      <details className={styles.picker} data-testid="theme-picker">
        <summary>
          Theme: <strong>{current ? current.name : draft.themeId || 'None (default look)'}</strong>
        </summary>
        <fieldset className={styles.pickerList} aria-describedby={errors.themeId ? errorId : undefined}>
          <legend className={styles.visuallyHidden}>Chapter theme</legend>
          {isLoading && <p role="status">Loading themes...</p>}
          <ProblemAlert error={error} />
          <label className={`${styles.option} ${own.tile}`}>
            <input type="radio" name="themeId" checked={draft.themeId === ''} onChange={() => set('themeId', '')} />
            <span className={own.emptyThumb} aria-hidden="true" />
            <span>None (default look)</span>
          </label>
          {themes.map((t) => (
            <label key={t.id} className={`${styles.option} ${own.tile}`}>
              <input type="radio" name="themeId" checked={draft.themeId === t.id} onChange={() => set('themeId', t.id)} />
              <Swatch theme={t} />
              <span>
                {t.name}
                {!t.builtIn && <> <span className={styles.muted}>(custom)</span></>}
              </span>
            </label>
          ))}
        </fieldset>
      </details>
      <PickerError id={errorId} error={errors.themeId} />
    </>
  )
}

const renderable = (layout: AdminLayout) => RENDERED_LAYOUTS.has(layout.definition.layout)

/** The picker's groups by kind (catalog.ts), in the server's order within each; empty groups are left out. */
function groupLayouts(layouts: readonly AdminLayout[]) {
  return LAYOUT_GROUPS.map((group) => ({ label: group.label, layouts: layouts.filter((l) => group.kinds.includes(l.definition.layout)) })).filter(
    (group) => group.layouts.length > 0,
  )
}

/** A built-in's hint; a custom layout first names the kind it copies. */
function hintFor(layout: AdminLayout): string {
  const kind = layout.definition.layout
  return layout.builtIn ? layoutHint(kind) : `${layoutLabel(kind)}: ${layoutHint(kind)}`
}

function LayoutPicker({ draft, errors, set }: ScenePickersProps) {
  const { data: layouts = [], isLoading, error } = useListLayoutsQuery()
  const current = layouts.find((l) => l.id === draft.layoutId)
  const errorId = useId()
  const baseId = useId()
  const pick = (layout: AdminLayout) => {
    if (!renderable(layout)) return
    set('layoutId', layout.id)
    // the legacy column stays in step where it can: it is what a chapter falls back to without its scene layout
    const legacy = legacyLayoutFor(layout.definition.layout)
    if (legacy) set('layout', legacy)
  }
  return (
    <>
      <details className={styles.picker} data-testid="layout-picker">
        <summary>
          Scene layout: <strong>{current ? current.name : draft.layoutId || 'None (the layout above)'}</strong>
        </summary>
        <fieldset className={styles.pickerList} aria-describedby={errors.layoutId ? errorId : undefined}>
          <legend className={styles.visuallyHidden}>Chapter scene layout</legend>
          {isLoading && <p role="status">Loading layouts...</p>}
          <ProblemAlert error={error} />
          <label className={`${styles.option} ${own.tile}`}>
            <input type="radio" name="layoutId" checked={draft.layoutId === ''} onChange={() => set('layoutId', '')} />
            <LayoutThumb />
            <span>None (the layout above)</span>
          </label>
          {groupLayouts(layouts).map((group, g) => (
            <div key={group.label} role="group" aria-labelledby={`${baseId}-g${g}`} className={styles.pickerGroup}>
              <span id={`${baseId}-g${g}`} className={styles.pickerGroupTitle}>
                {group.label}
              </span>
              {group.layouts.map((l) => {
                const ready = renderable(l)
                const hintId = `${baseId}-${l.id}`
                return (
                  <label key={l.id} className={`${styles.option} ${own.tile}`} data-disabled={ready ? undefined : ''}>
                    <input
                      type="radio"
                      name="layoutId"
                      value={l.id}
                      checked={draft.layoutId === l.id}
                      disabled={!ready}
                      aria-describedby={hintId}
                      onChange={() => pick(l)}
                    />
                    <LayoutThumb kind={l.definition.layout} />
                    <span className={styles.optionText}>
                      <span>
                        {l.name}
                        {!ready && <> <span className={styles.muted}>(unavailable)</span></>}
                      </span>
                      {/* the hint describes the radio (aria-describedby) without becoming part of its name */}
                      <span id={hintId} className={styles.muted} aria-hidden="true">
                        {hintFor(l)}
                      </span>
                    </span>
                  </label>
                )
              })}
            </div>
          ))}
        </fieldset>
      </details>
      <PickerError id={errorId} error={errors.layoutId} />
    </>
  )
}

function TransitionFields({ draft, errors, set }: ScenePickersProps) {
  return (
    <div className={styles.formGrid}>
      <Field label="Transition in" error={errors.transitionIn} hint="How the chapter opens. Empty uses the theme's.">
        {(p) => (
          <select {...p} value={draft.transitionIn} onChange={(e) => set('transitionIn', e.target.value as WorldDraft['transitionIn'])}>
            <option value="">Theme default</option>
            {SCENE_TRANSITION_IDS.map((id) => (
              <option key={id} value={id}>
                {transitionLabel(id)}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Duration (ms)" error={errors.transitionMs} hint={`${TRANSITION_MS_MIN} to ${TRANSITION_MS_MAX}. Empty uses the theme's.`}>
        {(p) => (
          <input
            {...p}
            type="number"
            min={TRANSITION_MS_MIN}
            max={TRANSITION_MS_MAX}
            step={100}
            value={draft.transitionMs}
            onChange={(e) => set('transitionMs', e.target.value)}
          />
        )}
      </Field>
      <Field label="Easing" error={errors.transitionEasing}>
        {(p) => (
          <select {...p} value={draft.transitionEasing} onChange={(e) => set('transitionEasing', e.target.value as WorldDraft['transitionEasing'])}>
            <option value="">Default</option>
            {EASING_IDS.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        )}
      </Field>
    </div>
  )
}

/** The chapter's look: theme, scene layout and the transition it opens with (docs/our-world-plan.md, Admin UI). */
export function ScenePickers(props: ScenePickersProps) {
  const titleId = useId()
  return (
    <section className={`${styles.field} ${styles.wide}`} aria-labelledby={titleId}>
      <span id={titleId}>Chapter look</span>
      <ThemePicker {...props} />
      <LayoutPicker {...props} />
      <TransitionFields {...props} />
    </section>
  )
}
