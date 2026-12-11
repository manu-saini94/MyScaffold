import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { useUpdateThemeMutation } from '../../services/scenesApi'
import { ScenePreview } from '../scenes/preview/ScenePreview'
import { contrastReport, type ContrastReport, type ContrastWarning } from '../scenes/theme/contrastReport'
import { themeDefinitionSchema, type ThemeDefinition } from '../scenes/theme/schema'
import { ContrastPanel, ROLE_LABELS } from './ContrastPanel'
import { JsonEditor } from './JsonEditor'
import { fieldErrors } from './problem'
import { useSamplePhotos } from './samplePhotos'
import { useSceneDraft } from './sceneDraft'
import { ThemeAmbientSection } from './themeSections/ThemeAmbientSection'
import { ThemeBackgroundSection } from './themeSections/ThemeBackgroundSection'
import { ThemeExtrasSection } from './themeSections/ThemeExtrasSection'
import { modeName, ThemePaletteSection } from './themeSections/ThemePaletteSection'
import { DefinitionErrors } from './sceneControls'
import { applyBlockedReason } from './testMode/applyBlocked'
import { DraftNotice } from './testMode/DraftNotice'
import { FullScreenTest } from './testMode/FullScreenTest'
import { TryFullScreenButton } from './testMode/TryFullScreenButton'
import { parseKeptTheme } from './testMode/keptDrafts'
import { sameData, usePersistTestDraft, useTestSession } from './testMode/useTestDraft'
import { Field, ProblemAlert } from './ui'
import type { AdminTheme } from './types'
import { useAdminVideos } from './VideoWallpapers'
import { useVideoTonesVersion } from '../scenes/wallpapers/videos'
import styles from './Admin.module.scss'
import scenes from './Scenes.module.scss'

const describeWarning = (w: ContrastWarning) =>
  `${modeName(w.mode)} ${ROLE_LABELS[w.role].toLowerCase()}: ${w.own} is ${w.change === 'nudged' ? `nudged to ${w.used}` : `replaced by ${w.used}`}`

/**
 * The report, or null while the form value does not pass the schema (the maths needs a whole palette). `tones` (the
 * version of the known video tones) is a dependency: an uploaded video's tones count once they have arrived.
 */
function useReport(value: unknown, valid: boolean, tones: number): ContrastReport | null {
  return useMemo(() => {
    if (!valid) return null
    const parsed = themeDefinitionSchema.safeParse(value)
    return parsed.success ? contrastReport(parsed.data) : null
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `tones` stands for the video tones contrastReport reads
  }, [value, valid, tones])
}

/** "The engine will adjust these colours": shown before a save, with the choice to save anyway or keep editing. */
function SaveWarning({ warnings, onSave, onCancel }: { warnings: ContrastWarning[]; onSave: () => void; onCancel: () => void }) {
  const titleId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  // focus the dialog's title, not "Save anyway": a stray Enter must never commit the save
  useEffect(() => heading.current?.focus(), [])
  return (
    <div role="alertdialog" aria-labelledby={titleId} className={scenes.warn} onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
      <h3 id={titleId} ref={heading} tabIndex={-1}>
        Adjusted colours
      </h3>
      <p>The engine changes these so they read (AA). The chapter stays readable; the theme shows its own colours only where they pass.</p>
      <ul>
        {warnings.map((w) => (
          <li key={`${w.mode}-${w.role}`}>{describeWarning(w)}</li>
        ))}
      </ul>
      <div className={styles.row}>
        <button type="button" className={styles.btn} onClick={onSave}>
          Save anyway
        </button>
        <button type="button" className={styles.btnGhost} onClick={onCancel}>
          Keep editing
        </button>
      </div>
    </div>
  )
}

/** Edits one custom theme: the form in sections, the contrast check, a live preview, and the Advanced JSON. */
export function ThemeEditor({ theme }: { theme: AdminTheme }) {
  // what the draft started from: the theme as opened, then as the server stored each save
  const [baseline, setBaseline] = useState(() => ({ name: theme.name, definition: theme.definition }))
  const session = useTestSession('theme', theme.id, parseKeptTheme, baseline)
  const draft = useSceneDraft(themeDefinitionSchema, session.restored?.definition ?? theme.definition)
  const [name, setName] = useState(session.restored?.name ?? theme.name)
  const { testing, setTesting } = session
  // the draft the warning was raised for: any later edit closes it (it would list stale colours)
  const [askedFor, setAskedFor] = useState<ThemeDefinition | null>(null)
  const [saved, setSaved] = useState<AdminTheme | null>(null)
  const [update, saving] = useUpdateThemeMutation()
  const saveButton = useRef<HTMLButtonElement>(null)
  const photos = useSamplePhotos()
  useAdminVideos()
  const report = useReport(draft.value, draft.valid, useVideoTonesVersion())
  const server = fieldErrors(saving.error)
  const jsonBroken = draft.jsonIssues.length > 0
  const blocked = !draft.valid || !name.trim() || !!report?.unreadable

  const save = async () => {
    setAskedFor(null)
    // the dialog's "Save anyway" may outlive the state that allowed it
    if (blocked) return
    setSaved(null)
    const sentText = draft.text
    try {
      const stored = await update({ id: theme.id, body: { name: name.trim(), definition: draft.value } }).unwrap()
      setSaved(stored)
      setBaseline({ name: stored.name, definition: stored.definition })
      // the stored version becomes the draft, except where it was edited while the save was on its way
      setName((current) => (current === name ? stored.name : current))
      draft.settle(sentText, stored.definition)
      session.dismissNotice()
    } catch {
      /* shown from saving.error */
    }
  }
  const requestSave = () => {
    if (blocked) return
    if (report && report.warnings.length > 0) setAskedFor(draft.value)
    else void save()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    requestSave()
  }

  // the unsaved draft is kept for the tab session while it differs from the saved theme (or the test is open)
  const kept = useMemo(() => ({ name, definition: draft.value }), [name, draft.value])
  const dirty = !sameData(kept, baseline)
  usePersistTestDraft('theme', theme.id, kept, baseline, dirty, session)
  // as the preview beside the form: a draft that does not pass its schema yet shows the saved theme
  const trial = useMemo(
    () => ({ theme: { id: theme.id, name: name.trim() || theme.name, definition: draft.valid ? draft.value : theme.definition } }),
    [theme.id, theme.name, theme.definition, name, draft.value, draft.valid],
  )
  // Apply is Save: back in the editor, with the contrast question and any error where they always show
  const apply = () => {
    setTesting(false)
    requestSave()
  }
  const discard = () => {
    draft.replace(baseline.definition)
    setName(baseline.name)
    setAskedFor(null)
    setSaved(null)
    session.dismissNotice()
    setTesting(false)
  }
  const cancel = () => {
    setAskedFor(null)
    saveButton.current?.focus()
  }

  return (
    <form className={scenes.editor} onSubmit={submit} noValidate aria-label={`Edit theme ${theme.name}`}>
      <div className={scenes.form}>
        <h2>Edit: {theme.name}</h2>
        <DraftNotice notice={session.notice} />
        <Field label="Name" error={server.name ?? (name.trim() ? undefined : 'A name is needed.')}>
          {(p) => <input {...p} type="text" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <p role="status" className={styles.muted}>
          {jsonBroken ? 'The form waits until the Advanced JSON below is valid again.' : ''}
        </p>
        <ThemePaletteSection draft={draft} disabled={jsonBroken} />
        <ThemeBackgroundSection draft={draft} disabled={jsonBroken} />
        <ThemeAmbientSection draft={draft} disabled={jsonBroken} />
        <ThemeExtrasSection draft={draft} disabled={jsonBroken} />
        <JsonEditor draft={draft} />
        <DefinitionErrors errors={server} />
        <ProblemAlert error={saving.error} />
        {/* only while it still applies: the palette may since have become unreadable, or need no adjustment */}
        {askedFor === draft.value && !blocked && report && report.warnings.length > 0 && (
          <SaveWarning warnings={report.warnings} onSave={() => void save()} onCancel={cancel} />
        )}
        <div className={styles.row}>
          <button ref={saveButton} type="submit" className={styles.btn} disabled={blocked || saving.isLoading}>
            {saving.isLoading ? 'Saving...' : 'Save theme'}
          </button>
          <TryFullScreenButton onClick={() => setTesting(true)} />
          <span role="status" className={saved ? styles.ok : undefined} data-testid="theme-save-status">
            {saved && 'Theme saved.'}
            {saved?.contrastWarnings && saved.contrastWarnings.length > 0 && ` The server confirms ${saved.contrastWarnings.length} adjusted colour(s).`}
          </span>
        </div>
      </div>
      {testing && (
        <FullScreenTest
          title={`Theme: ${name.trim() || theme.name}`}
          overrides={trial}
          applyLabel="Apply: save this theme"
          applyNote="Nothing is saved until you Apply. This look is on trial in every chapter."
          applying={saving.isLoading}
          applyBlocked={applyBlockedReason('theme', name, draft.valid, !!report?.unreadable)}
          onApply={apply}
          onDiscard={discard}
          onBack={() => setTesting(false)}
        />
      )}
      <div className={scenes.aside}>
        <ContrastPanel report={report} />
        <ScenePreview label="Theme preview" scene={{ theme: draft.valid ? draft.value : theme.definition, layout: null, title: name || theme.name }} photos={photos} />
      </div>
    </form>
  )
}
