import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCreateWorldMutation, useDeleteWorldMutation, useUpdateWorldMutation } from '../../services/adminApi'
import { BasicsSection, CoverSection, LookSection, PublishSection, StorySection } from './ChapterSectionPanels'
import { errorCounts, firstErrorSection, sectionOfField, SECTIONS, type SectionId } from './chapterSections'
import { ChapterTabs, panelId, tabId } from './ChapterTabs'
import { LeaveGuard } from './LeaveGuard'
import { MomentsEditor, type MomentsHandle } from './MomentsEditor'
import { CLEAN_MOMENTS, type MomentsStatus } from './momentsModel'
import { fieldErrors } from './problem'
import { DraftNotice } from './testMode/DraftNotice'
import { FullScreenTest } from './testMode/FullScreenTest'
import { parseKeptChapter } from './testMode/keptDrafts'
import { TryFullScreenButton } from './testMode/TryFullScreenButton'
import { usePersistTestDraft, useTestSession } from './testMode/useTestDraft'
import { ConfirmButton, ProblemAlert } from './ui'
import type { AdminWorld } from './types'
import { VideosEditor } from './VideosEditor'
import type { ChapterKind } from '../../types/api'
import { EMPTY_DRAFT, draftFromWorld, sameDraft, sameSavedChapter, slugify, toWorldRequest, validateDraft, type WorldDraft } from './worldForm'
import admin from './Admin.module.scss'
import styles from './ChapterEditor.module.scss'

/** The draft, whether it differs from what the server last accepted, and the client's own field errors. */
function useChapterDraft(baseline: WorldDraft, kept: WorldDraft | null) {
  // a draft the tab kept (the full-screen test) comes back as edits over the saved chapter
  const [draft, setDraft] = useState<WorldDraft>(() => kept ?? baseline)
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({})
  const set = <K extends keyof WorldDraft>(key: K, value: WorldDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }))
    setClientErrors((e) => (key in e ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)) : e))
  }
  const discard = () => {
    setDraft(baseline)
    setClientErrors({})
  }
  return { draft, set, discard, dirty: !sameDraft(draft, baseline), clientErrors, setClientErrors }
}

function DeleteZone({ world, onDeleted }: { world: AdminWorld; onDeleted: () => void }) {
  const [remove, removal] = useDeleteWorldMutation()
  return (
    <div className={styles.danger}>
      <h3>Delete this chapter</h3>
      <p className={admin.muted}>
        Deleting removes its {world.kind === 'VIDEO' ? 'videos' : 'moments'}. Letters are kept without a chapter.
      </p>
      <div>
        <ConfirmButton
          label="Delete chapter"
          confirmLabel={world.kind === 'VIDEO' ? `Yes, delete (${world.videoCount ?? 0} videos)` : `Yes, delete (${world.momentCount} moments)`}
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

/** Photos or videos: asked only for a new chapter. */
function KindChoice({ kind, onChange }: { kind: ChapterKind; onChange: (kind: ChapterKind) => void }) {
  const option = (value: ChapterKind, label: string) => (
    <label className={styles.check}>
      <input type="radio" name="chapter-kind" checked={kind === value} onChange={() => onChange(value)} />
      {label}
    </label>
  )
  return (
    <fieldset className={admin.row}>
      <legend>This chapter holds</legend>
      {option('PHOTO', 'Photos')}
      {option('VIDEO', 'Videos')}
      <span className={admin.muted}>This cannot be changed later.</span>
    </fieldset>
  )
}

/** Create (world omitted) or edit one chapter. Remounted per chapter through `key`, so the draft never leaks between them. */
export function WorldEditor({ world }: { world?: AdminWorld }) {
  const navigate = useNavigate()
  const chapterId = world?.id ?? 'new'
  const [baseline, setBaseline] = useState<WorldDraft>(() => (world ? draftFromWorld(world) : EMPTY_DRAFT))
  const session = useTestSession('chapter', chapterId, parseKeptChapter, baseline, sameSavedChapter)
  const { restored, testing, setTesting } = session
  const { draft, set, discard, dirty, clientErrors, setClientErrors } = useChapterDraft(baseline, restored)
  const [slugTouched, setSlugTouched] = useState(Boolean(world) || (!!restored && restored.slug !== slugify(restored.title)))
  const [section, setSection] = useState<SectionId>('basics')
  const [saved, setSaved] = useState(false)
  const [moments, setMoments] = useState<MomentsStatus>(CLEAN_MOMENTS)
  const momentsRef = useRef<MomentsHandle>(null)
  const [uploading, setUploading] = useState(false)
  // chosen once, when the chapter is made
  const [kind, setKind] = useState<ChapterKind>(world?.kind ?? 'PHOTO')
  const video = kind === 'VIDEO'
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
  const save = async () => {
    if (saving) return
    setSaved(false)
    const found = validateDraft(draft)
    setClientErrors(found)
    if (Object.keys(found).length > 0) return reveal(found)
    try {
      if (!world) {
        const created = await create({ ...toWorldRequest(draft), kind }).unwrap()
        // the kept draft belonged to the chapter that now exists: the next new chapter starts empty
        session.drop()
        return leaveTo(`/admin/worlds/${created.id}`)
      }
      await update({ id: world.id, body: toWorldRequest(draft) }).unwrap()
      setBaseline(draft)
      session.dismissNotice()
    } catch (failure) {
      // the message itself is shown from saveError
      return reveal(fieldErrors(failure))
    }
    if (moments.dirty && !(await momentsRef.current?.save())) return setSection('photos')
    setSaved(true)
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void save()
  }

  // the unsaved draft is kept for the tab session while it differs from the saved chapter (or the test is open)
  usePersistTestDraft('chapter', chapterId, draft, baseline, dirty, session)
  const trial = useMemo(() => ({ chapter: { worldId: world?.id, draft } }), [world?.id, draft])
  // Apply is Save: back in the editor, where the sections show any problem
  const apply = () => {
    setTesting(false)
    void save()
  }
  const discardDraft = () => {
    discard()
    setSaved(false)
    session.dismissNotice()
    setTesting(false)
  }

  const fields = { draft, set, errors }
  const contents: Record<SectionId, ReactNode> = {
    basics: (
      <>
        {!world && <KindChoice kind={kind} onChange={setKind} />}
        <BasicsSection {...fields} slugFollowsTitle={!slugTouched} onSlugTyped={() => setSlugTouched(true)} />
      </>
    ),
    look: <LookSection {...fields} worldId={world?.id} />,
    story: <StorySection {...fields} />,
    photos: (
      <>
        <CoverSection {...fields} video={video} />
        {!world ? (
          <p className={admin.muted}>Create the chapter first, then add its {video ? 'videos' : 'photos'} here.</p>
        ) : video ? (
          <VideosEditor worldId={world.id} onBusy={setUploading} />
        ) : (
          <MomentsEditor worldId={world.id} ref={momentsRef} onStatus={setMoments} />
        )}
      </>
    ),
    publish: <PublishSection {...fields} danger={world && <DeleteZone world={world} onDeleted={() => leaveTo('/admin/worlds')} />} />,
  }

  return (
    <form className={styles.editor} onSubmit={submit} noValidate aria-label={world ? 'Edit chapter' : 'New chapter'}>
      <h2>{world ? `Edit: ${world.title}` : 'New chapter'}</h2>
      <DraftNotice notice={session.notice} />
      <ChapterTabs current={section} problems={problems} onSelect={setSection} video={video} />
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
        <LeaveGuard dirty={unsaved || uploading} leaving={leaving} covered={testing} onUncover={() => setTesting(false)} onLeave={session.drop} />
        <div className={styles.actions}>
          <button type="submit" className={styles.primary} disabled={saving}>
            {saving ? 'Saving...' : world ? 'Save chapter' : 'Create chapter'}
          </button>
          <TryFullScreenButton onClick={() => setTesting(true)} />
          {unsaved && <span className={admin.muted}>Unsaved changes</span>}
          {saved && !unsaved && (
            <span role="status" className={admin.ok}>
              Chapter saved.
            </span>
          )}
        </div>
      </div>
      {testing && (
        <FullScreenTest
          title={`Chapter: ${draft.title.trim() || 'New chapter'}`}
          overrides={trial}
          applyLabel={world ? 'Apply: save this chapter' : 'Apply: create this chapter'}
          applyNote={
            'Nothing is saved until you Apply. Photos shown are the saved ones, and no viewing progress is recorded.' +
            (moments.dirty ? ' You have unsaved photo changes: they are not shown here, Apply saves them too, and Discard keeps them.' : '')
          }
          applying={saving}
          onApply={apply}
          onDiscard={discardDraft}
          onBack={() => setTesting(false)}
        />
      )}
    </form>
  )
}
