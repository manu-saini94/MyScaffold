import { useState, type FormEvent } from 'react'
import { useListThemesQuery, useUpdateLayoutMutation } from '../../services/scenesApi'
import { layoutLabel } from '../scenes/layouts/catalog'
import { SCENE_LAYOUTS } from '../scenes/layouts/registry'
import { LAYOUT_KINDS, layoutDefinitionSchema, type LayoutDefinition } from '../scenes/layouts/schema'
import { ScenePreview } from '../scenes/preview/ScenePreview'
import { JsonEditor } from './JsonEditor'
import { LayoutParamsSection } from './LayoutParamsSection'
import { fieldErrors } from './problem'
import { useSamplePhotos } from './samplePhotos'
import { DefinitionErrors, Section, SelectField } from './sceneControls'
import { useSceneDraft } from './sceneDraft'
import { Field, ProblemAlert } from './ui'
import type { AdminLayout } from './types'
import styles from './Admin.module.scss'
import scenes from './Scenes.module.scss'

/** The shared layout schema plus the chosen layout's own params schema, so both the form and the JSON get its rules. */
export const editorLayoutSchema = layoutDefinitionSchema.superRefine((definition, ctx) => {
  const entry = SCENE_LAYOUTS[definition.layout]
  if (!entry || !definition.params) return
  const checked = entry.paramsSchema.safeParse(definition.params)
  for (const issue of checked.success ? [] : checked.error.issues) {
    ctx.addIssue({ code: 'custom', message: issue.message, path: ['params', ...issue.path] })
  }
})

/** Edits one custom layout: the preset, its phone fallback and params, with a live preview and the Advanced JSON. */
export function LayoutEditor({ layout }: { layout: AdminLayout }) {
  const draft = useSceneDraft(editorLayoutSchema, layout.definition)
  const [name, setName] = useState(layout.name)
  const [themeId, setThemeId] = useState('')
  const [saved, setSaved] = useState(false)
  const [update, saving] = useUpdateLayoutMutation()
  const { data: themes = [] } = useListThemesQuery()
  const photos = useSamplePhotos()
  const server = fieldErrors(saving.error)
  const jsonBroken = draft.jsonIssues.length > 0
  const d = draft.value
  const previewTheme = themes.find((t) => t.id === themeId)?.definition ?? null

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!draft.valid || !name.trim()) return
    setSaved(false)
    try {
      await update({ id: layout.id, body: { name: name.trim(), definition: d } }).unwrap()
      setSaved(true)
    } catch {
      /* shown from saving.error */
    }
  }

  const setKind = (kind: LayoutDefinition['layout'] | '') => {
    // params belong to a layout: a new layout starts from its own defaults
    // a phone fallback naming the new layout itself would be a no-op: dropped
    if (kind && kind !== d.layout) draft.replace({ layout: kind, ...(d.mobileFallback && d.mobileFallback !== kind ? { mobileFallback: d.mobileFallback } : {}) })
  }

  return (
    <form className={scenes.editor} onSubmit={submit} noValidate aria-label={`Edit layout ${layout.name}`}>
      <div className={scenes.form}>
        <h2>Edit: {layout.name}</h2>
        <Field label="Name" error={server.name ?? (name.trim() ? undefined : 'A name is needed.')}>
          {(p) => <input {...p} type="text" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <p role="status" className={styles.muted}>
          {jsonBroken ? 'The form waits until the Advanced JSON below is valid again.' : ''}
        </p>
        <Section title="Layout" disabled={jsonBroken}>
          <SelectField label="Layout" value={d.layout} options={LAYOUT_KINDS} describe={layoutLabel} error={draft.fieldErrors.layout} onChange={setKind} />
          <SelectField
            label="Mobile fallback"
            value={d.mobileFallback ?? ''}
            options={LAYOUT_KINDS.filter((k) => k !== d.layout)}
            describe={layoutLabel}
            empty="None (the same layout on phones)"
            hint="Drawn instead on narrow or touch screens."
            onChange={(v) => draft.edit(['mobileFallback'], v || null)}
          />
        </Section>
        <LayoutParamsSection draft={draft} disabled={jsonBroken} />
        <JsonEditor draft={draft} />
        <DefinitionErrors errors={server} />
        <ProblemAlert error={saving.error} />
        <div className={styles.row}>
          <button type="submit" className={styles.btn} disabled={!draft.valid || !name.trim() || saving.isLoading}>
            {saving.isLoading ? 'Saving...' : 'Save layout'}
          </button>
          <span role="status" className={saved ? styles.ok : undefined}>
            {saved && 'Layout saved.'}
          </span>
        </div>
      </div>
      <div className={scenes.aside}>
        <SelectField
          label="Preview in theme"
          value={themeId}
          options={themes.map((t) => t.id)}
          empty="No theme (the plain look)"
          describe={(id) => themes.find((t) => t.id === id)?.name ?? id}
          onChange={setThemeId}
        />
        <ScenePreview label="Layout preview" scene={{ theme: previewTheme, layout: draft.valid ? d : layout.definition, title: name || layout.name }} photos={photos} />
      </div>
    </form>
  )
}
