import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCreateWorldMutation, useDeleteWorldMutation, useUpdateWorldMutation } from '../../services/adminApi'
import { BasicsSection, CoverSection, LookSection, PublishSection, StorySection } from './ChapterSectionPanels'
import { errorCounts, firstErrorSection, sectionOfField, SECTIONS, type SectionId } from './chapterSections'
import { ChapterTabs, panelId, tabId } from './ChapterTabs'
import { LeaveGuard } from './LeaveGuard'
import { MomentsEditor, type MomentsHandle } from './MomentsEditor'
import { CLEAN_MOMENTS, type MomentsStatus } from './momentsModel'
import { fieldErrors } from './problem'
import { ConfirmButton, ProblemAlert } from './ui'
import type { AdminWorld } from './types'
import { EMPTY_DRAFT, draftFromWorld, sameDraft, toWorldRequest, validateDraft, type WorldDraft } from './worldForm'
import admin from './Admin.module.scss'
import styles from './ChapterEditor.module.scss'

/** The draft, whether it differs from what the server last accepted, and the client's own field errors. */
function useChapterDraft(world: AdminWorld | undefined) {
  const [draft, setDraft] = useState<WorldDraft>(() => (world ? draftFromWorld(world) : EMPTY_DRAFT))
  const [baseline, setBaseline] = useState(draft)
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({})
  const set = <K extends keyof WorldDraft>(key: K, value: WorldDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }))
    setClientErrors((e) => (key in e ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)) : e))
  }
  return { draft, set, dirty: !sameDraft(draft, baseline), setBaseline, clientErrors, setClientErrors }
}

function DeleteZone({ world, onDeleted }: { world: AdminWorld; onDeleted: () => void }) {
  const [remove, removal] = useDeleteWorldMutation()
  return (
    <div className={styles.danger}>
      <h3>Delete this chapter</h3>
      <p className={admin.muted}>Deleting removes its moments. Letters are kept without a chapter.</p>
      <div>
        <ConfirmButton
          label="Delete chapter"
          confirmLabel={`Yes, delete (${world.momentCount} moments)`}
          busy={removal.isLoading}
          onConfirm={() => void remove(world.id).unwrap().then(onDeleted, () => undefined)}
        />
      </div>
      <ProblemAlert error={removal.error} />
    </div>
  )
}

/** Server field errors the editor has no field for, so none goes unseen. */
function UnplacedErrors({ errors }: { errors: Record<string, string> }) {
  const unplaced = Object.entries(errors).filter(([field]) => sectionOfField(field) === null)
  if (unplaced.length === 0) return null
  return (
    <ul className={admin.alert}>
      {unplaced.map(([field, message]) => (
        <li key={field}>
          {field}: {message}
        </li>
      ))}
    </ul>
  )
}

/** Create (world omitted) or edit one chapter. Remounted per chapter through `key`, so the draft never leaks between them. */
export function WorldEditor({ world }: { world?: AdminWorld }) {
  const navigate = useNavigate()
  const { draft, set, dirty, setBaseline, clientErrors, setClientErrors } = useChapterDraft(world)
  const [slugTouched, setSlugTouched] = useState(Boolean(world))
  const [section, setSection] = useState<SectionId>('basics')
  const [saved, setSaved] = useState(false)
  const [moments, setMoments] = useState<MomentsStatus>(CLEAN_MOMENTS)
  const momentsRef = useRef<MomentsHandle>(null)
  const leaving = useRef(false)
  const [create, creation] = useCreateWorldMutation()
  const [update, updating] = useUpdateWorldMutation()

  const saving = creation.isLoading || updating.isLoading || moments.saving
  const saveError = world ? updating.error : creation.error
  const errors: Record<string, string> = { ...fieldErrors(saveError), ...clientErrors }
  const counts = errorCounts(errors)
  const problems = { ...counts, photos: counts.photos + moments.problems }
  const unsaved = dirty || moments.dirty

  /** Opens the first section with a problem, unless the open one already shows one. */
  const reveal = (found: Record<string, string>) => {
    const target = firstErrorSection(found)
    if (target) setSection((open) => (errorCounts(found)[open] > 0 ? open : target))
  }

  const leaveTo = (path: string) => {
    leaving.current = true
    void navigate(path)
  }

  /** The chapter first, then any unsaved moments (they have their own request). */
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    setSaved(false)
    const found = validateDraft(draft)
    setClientErrors(found)
    if (Object.keys(found).length > 0) return reveal(found)
    try {
      if (!world) {
        const created = await create(toWorldRequest(draft)).unwrap()
        return leaveTo(`/admin/worlds/${created.id}`)
      }
      await update({ id: world.id, body: toWorldRequest(draft) }).unwrap()
      setBaseline(draft)
    } catch (failure) {
      // the message itself is shown from saveError
      return reveal(fieldErrors(failure))
    }
    if (moments.dirty && !(await momentsRef.current?.save())) return setSection('photos')
    setSaved(true)
  }

  const fields = { draft, set, errors }
  const contents: Record<SectionId, ReactNode> = {
    basics: <BasicsSection {...fields} slugFollowsTitle={!slugTouched} onSlugTyped={() => setSlugTouched(true)} />,
    look: <LookSection {...fields} worldId={world?.id} />,
    story: <StorySection {...fields} />,
    photos: (
      <>
        <CoverSection {...fields} />
        {world ? (
          <MomentsEditor worldId={world.id} ref={momentsRef} onStatus={setMoments} />
        ) : (
          <p className={admin.muted}>Create the chapter first, then add its photos here.</p>
        )}
      </>
    ),
    publish: <PublishSection {...fields} danger={world && <DeleteZone world={world} onDeleted={() => leaveTo('/admin/worlds')} />} />,
  }

  return (
    <form className={styles.editor} onSubmit={submit} noValidate aria-label={world ? 'Edit chapter' : 'New chapter'}>
      <h2>{world ? `Edit: ${world.title}` : 'New chapter'}</h2>
      <ChapterTabs current={section} problems={problems} onSelect={setSection} />
      {/* every panel stays mounted, so switching sections never loses an edit; locked only while creating */}
      <fieldset className={styles.panels} disabled={creation.isLoading}>
        {SECTIONS.map((s) => (
          <div key={s.id} role="tabpanel" id={panelId(s.id)} aria-labelledby={tabId(s.id)} className={styles.panel} hidden={section !== s.id}>
            {contents[s.id]}
          </div>
        ))}
      </fieldset>
      <div className={styles.saveBar} data-testid="save-bar">
        <ProblemAlert error={saveError} />
        <UnplacedErrors errors={errors} />
        <LeaveGuard dirty={unsaved} leaving={leaving} />
        <div className={styles.actions}>
          <button type="submit" className={styles.primary} disabled={saving}>
            {saving ? 'Saving...' : world ? 'Save chapter' : 'Create chapter'}
          </button>
          {unsaved && <span className={admin.muted}>Unsaved changes</span>}
          {saved && !unsaved && (
            <span role="status" className={admin.ok}>
              Chapter saved.
            </span>
          )}
        </div>
      </div>
    </form>
  )
}
