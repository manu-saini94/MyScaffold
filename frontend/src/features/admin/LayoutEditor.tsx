import { useMemo, useState, type FormEvent } from 'react'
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
import { applyBlockedReason } from './testMode/applyBlocked'
import { DraftNotice } from './testMode/DraftNotice'
import { FullScreenTest } from './testMode/FullScreenTest'
import { parseKeptLayout } from './testMode/keptDrafts'
import { TryFullScreenButton } from './testMode/TryFullScreenButton'
import { sameData, usePersistTestDraft, useTestSession } from './testMode/useTestDraft'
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
  // what the draft started from: the layout as opened, then as the server stored each save
  const [baseline, setBaseline] = useState(() => ({ name: layout.name, definition: layout.definition }))
  const session = useTestSession('layout', layout.id, parseKeptLayout, baseline)
  const draft = useSceneDraft(editorLayoutSchema, session.restored?.definition ?? layout.definition)
  const [name, setName] = useState(session.restored?.name ?? layout.name)
  const { testing, setTesting } = session
  const [themeId, setThemeId] = useState('')
  const [saved, setSaved] = useState(false)
  const [update, saving] = useUpdateLayoutMutation()
  const { data: themes = [] } = useListThemesQuery()
  const photos = useSamplePhotos()
  const server = fieldErrors(saving.error)
  const jsonBroken = draft.jsonIssues.length > 0
  const d = draft.value
  const previewTheme = themes.find((t) => t.id === themeId)?.definition ?? null

  const save = async () => {
    if (!draft.valid || !name.trim()) return
    setSaved(false)
    const sentText = draft.text
    try {
      const stored = await update({ id: layout.id, body: { name: name.trim(), definition: d } }).unwrap()
      setSaved(true)
      setBaseline({ name: stored.name, definition: stored.definition })
      // the stored version becomes the draft, except where it was edited while the save was on its way
      setName((current) => (current === name ? stored.name : current))
      draft.settle(sentText, stored.definition)
      session.dismissNotice()
    } catch {
      /* shown from saving.error */
    }
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void save()
  }

  // the unsaved draft is kept for the tab session while it differs from the saved layout (or the test is open)
  const kept = useMemo(() => ({ name, definition: d }), [name, d])
  const dirty = !sameData(kept, baseline)
  usePersistTestDraft('layout', layout.id, kept, baseline, dirty, session)
  const trial = useMemo(() => {
    const chosen = themes.find((t) => t.id === themeId)
    return {
      // as the preview beside the form: a draft that does not pass its schema yet shows the saved layout
      layout: { id: layout.id, name: name.trim() || layout.name, definition: draft.valid ? d : layout.definition },
      ...(chosen ? { theme: { id: chosen.id, name: chosen.name, definition: chosen.definition } } : {}),
    }
  }, [layout.id, layout.name, layout.definition, name, d, draft.valid, themes, themeId])
  // Apply is Save: back in the editor, where the result and any error always show
  const apply = () => {
    setTesting(false)
    void save()
  }
  const discard = () => {
    draft.replace(baseline.definition)
    setName(baseline.name)
    setSaved(false)
    session.dismissNotice()
    setTesting(false)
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
        <DraftNotice notice={session.notice} />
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
          <TryFullScreenButton onClick={() => setTesting(true)} />
          <span role="status" className={saved ? styles.ok : undefined}>
            {saved && 'Layout saved.'}
          </span>
        </div>
      </div>
      {testing && (
        <FullScreenTest
          title={`Layout: ${name.trim() || layout.name}`}
          overrides={trial}
          applyLabel="Apply: save this layout"
          applyNote="Nothing is saved until you Apply. This layout is on trial in every chapter."
          applying={saving.isLoading}
          applyBlocked={applyBlockedReason('layout', name, draft.valid)}
          onApply={apply}
          onDiscard={discard}
          onBack={() => setTesting(false)}
        />
      )}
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
