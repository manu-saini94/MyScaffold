import { useEffect, useId, useImperativeHandle, useState, type Ref } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useGetMomentsQuery, useReplaceMomentsMutation } from '../../services/adminApi'
import { MediaGrid, PickTile } from './MediaGrid'
import { CLEAN_MOMENTS, fromMedia, fromServer, move, sameMoments, toMomentInputs, type EditableMoment, type MomentsStatus } from './momentsModel'
import { fieldErrors, readAdminProblem } from './problem'
import { ProblemAlert } from './ui'
import { mediaUrl } from '../../services/media'
import { HeartGlyph } from '../../components/WorldIcon/WorldGlyph'
import styles from './Admin.module.scss'
import own from './ChapterEditor.module.scss'

const MAX_MOMENTS = 500

export interface MomentsHandle {
  /** Saves the list as it stands; false when it was not accepted (the reason is shown in the list). */
  save: () => Promise<boolean>
}

interface MomentsProps {
  worldId: string
  ref?: Ref<MomentsHandle>
  onStatus?: (status: MomentsStatus) => void
}

interface RowProps {
  item: EditableMoment
  index: number
  count: number
  errors: Record<string, string>
  onChange: (patch: Partial<EditableMoment>) => void
  onMove: (to: number) => void
  onRemove: () => void
}

/** The place is printed for viewers as typed: a reminder next to the field. */
export const PLACE_HINT = 'Shown to viewers as written: avoid exact addresses'

/** A visible short label; the photo number stays in the accessible name. */
function Named({ text, index }: { text: string; index: number }) {
  return (
    <span>
      {text}{' '}
      <span className={styles.visuallyHidden}>(photo {index + 1})</span>
    </span>
  )
}

/** Note, date and place, behind a disclosure to keep the rows short; an error inside opens it. */
function MomentDetails({ item, index, errors, onChange }: Pick<RowProps, 'item' | 'index' | 'errors' | 'onChange'>) {
  const placeHintId = useId()
  const [open, setOpen] = useState(false)
  const err = (field: string) => errors[`moments[${index}].${field}`]
  const hiddenError = ['note', 'happenedOn', 'place'].some((field) => err(field))
  return (
    <details className={styles.picker} open={open || hiddenError} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>More details: note, date, place</summary>
      <div className={`${styles.formGrid} ${own.details}`}>
        <div className={`${styles.field} ${styles.wide}`}>
          <label>
            <Named text="Note" index={index} />
            <textarea value={item.note} aria-invalid={Boolean(err('note'))} onChange={(e) => onChange({ note: e.target.value })} />
          </label>
          {err('note') && <span className={styles.fieldError}>{err('note')}</span>}
        </div>
        <div className={styles.field}>
          <label>
            <Named text="Date" index={index} />
            <input
              type="date"
              value={item.happenedOn}
              aria-invalid={Boolean(err('happenedOn'))}
              onChange={(e) => onChange({ happenedOn: e.target.value })}
            />
          </label>
          {err('happenedOn') && <span className={styles.fieldError}>{err('happenedOn')}</span>}
        </div>
        <div className={styles.field}>
          <label>
            <Named text="Place" index={index} />
            <input
              type="text"
              value={item.place}
              aria-invalid={Boolean(err('place'))}
              aria-describedby={placeHintId}
              onChange={(e) => onChange({ place: e.target.value })}
            />
          </label>
          <span id={placeHintId} className={styles.muted}>
            {PLACE_HINT}
          </span>
          {err('place') && <span className={styles.fieldError}>{err('place')}</span>}
        </div>
      </div>
    </details>
  )
}

function MomentRow({ item, index, count, errors, onChange, onMove, onRemove }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.key,
  })
  const captionError = errors[`moments[${index}].caption`]
  const label = (text: string) => `${text} (photo ${index + 1})`
  return (
    <li ref={setNodeRef} className={own.moment} data-dragging={isDragging} style={{ transform: CSS.Transform.toString(transform), transition }}>
      <div className={own.momentLine}>
        <button type="button" ref={setActivatorNodeRef} className={`${styles.btnGhost} ${own.iconButton} ${own.handle}`} aria-label={label('Drag to reorder')} title="Drag to reorder" {...attributes} {...listeners}>
          ⠿
        </button>
        <img className={own.photo} src={mediaUrl(item.mediaId, 'thumb')} alt="" width={56} height={56} loading="lazy" />
        <div className={`${styles.field} ${own.captionCell}`}>
          <label>
            <span className={styles.visuallyHidden}>Caption (photo {index + 1})</span>
            <input type="text" className={own.caption} placeholder="Caption" value={item.caption} aria-invalid={Boolean(captionError)} onChange={(e) => onChange({ caption: e.target.value })} />
          </label>
          {captionError && <span className={styles.fieldError}>{captionError}</span>}
        </div>
        <div className={own.momentTools}>
          <button type="button" className={`${styles.btnGhost} ${own.iconButton}`} aria-label={label('Move up')} title="Move up" disabled={index === 0} onClick={() => onMove(index - 1)}>
            ↑
          </button>
          <button type="button" className={`${styles.btnGhost} ${own.iconButton}`} aria-label={label('Move down')} title="Move down" disabled={index === count - 1} onClick={() => onMove(index + 1)}>
            ↓
          </button>
          <label className={`${own.check} ${own.favourite}`} title="Favourite">
            <input type="checkbox" checked={item.favourite} onChange={(e) => onChange({ favourite: e.target.checked })} />
            <HeartGlyph className={own.heart} />
            <span className={styles.visuallyHidden}>Favourite (photo {index + 1})</span>
          </label>
          <button type="button" className={`${styles.btnDanger} ${own.iconButton}`} aria-label={label('Remove')} title="Remove" onClick={onRemove}>
            ✕
          </button>
        </div>
      </div>
      <MomentDetails item={item} index={index} errors={errors} onChange={onChange} />
    </li>
  )
}

/** The list being edited, what the server last accepted, and saving it. */
function useMomentsDraft({ worldId, ref, onStatus }: MomentsProps, initial: EditableMoment[]) {
  const [items, setItems] = useState(initial)
  const [baseline, setBaseline] = useState(initial)
  const [saved, setSaved] = useState(false)
  const [replace, result] = useReplaceMomentsMutation()
  const tooMany = items.length > MAX_MOMENTS
  const errors = fieldErrors(result.error)
  const dirty = !sameMoments(items, baseline)
  const problems = Object.keys(errors).length || (result.error || tooMany ? 1 : 0)
  const saving = result.isLoading

  const edit = (next: EditableMoment[]) => {
    setItems(next)
    result.reset()
    setSaved(false)
  }
  const save = async () => {
    if (tooMany) return false
    try {
      await replace({ worldId, moments: toMomentInputs(items) }).unwrap()
      setBaseline(items)
      setSaved(true)
      return true
    } catch {
      return false // shown from result.error
    }
  }
  useImperativeHandle(ref, () => ({ save }))
  useEffect(() => {
    onStatus?.({ dirty, saving, problems })
  }, [onStatus, dirty, saving, problems])
  useEffect(() => () => onStatus?.(CLEAN_MOMENTS), [onStatus])

  return { items, edit, save, saved, saving, tooMany, errors, error: result.error }
}

function MomentsList({ initial, onReload, ...props }: MomentsProps & { initial: EditableMoment[]; onReload: () => void }) {
  const { items, edit, save, saved, saving, tooMany, errors, error } = useMomentsDraft(props, initial)
  const [adding, setAdding] = useState(false)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    edit(move(items, items.findIndex((i) => i.key === active.id), items.findIndex((i) => i.key === over.id)))
  }
  const toggleMedia = (media: Parameters<typeof fromMedia>[0]) => {
    edit(items.some((i) => i.mediaId === media.id) ? items.filter((i) => i.mediaId !== media.id) : [...items, fromMedia(media)])
  }
  const conflict = readAdminProblem(error)?.code === 'moments-conflict'
  return (
    <div className={own.moments}>
      <h3>Moments ({items.length})</h3>
      <div className={styles.row}>
        <button type="button" className={styles.btnGhost} aria-expanded={adding} onClick={() => setAdding(!adding)}>
          {adding ? 'Close library' : 'Add photos from library'}
        </button>
        <button type="button" className={styles.btnGhost} onClick={() => void save()} disabled={saving || tooMany}>
          {saving ? 'Saving...' : 'Save moments'}
        </button>
        {saved && <span role="status" className={styles.ok}>Moments saved.</span>}
      </div>
      {tooMany && <p role="alert" className={styles.fieldError}>At most {MAX_MOMENTS} moments per chapter.</p>}
      {conflict ? (
        <div role="alert" className={styles.alert}>
          <span>The chapter or its photos changed while you were editing. Reload to see the current moments; your unsaved edits will be lost.</span>
          <button type="button" className={styles.btn} onClick={onReload}>
            Reload moments
          </button>
        </div>
      ) : (
        <ProblemAlert error={error} />
      )}
      {adding && (
        <div className={own.library}>
          <MediaGrid renderItem={(m) => <PickTile media={m} selected={items.some((i) => i.mediaId === m.id)} onPick={toggleMedia} />} />
        </div>
      )}
      {items.length === 0 ? (
        <p className={styles.muted}>No moments yet. Add photos from the library.</p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={items.map((i) => i.key)} strategy={verticalListSortingStrategy}>
            <ol className={styles.moments} aria-label="Moments in display order">
              {items.map((item, index) => (
                <MomentRow
                  key={item.key}
                  item={item}
                  index={index}
                  count={items.length}
                  errors={errors}
                  onChange={(patch) => edit(items.map((i) => (i.key === item.key ? { ...i, ...patch } : i)))}
                  onMove={(to) => edit(move(items, index, to))}
                  onRemove={() => edit(items.filter((i) => i.key !== item.key))}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
    </div>
  )
}

/** Loads a chapter's moments and mounts the editor; `reload` refetches and discards unsaved edits. */
export function MomentsEditor(props: MomentsProps) {
  const { data, error, refetch } = useGetMomentsQuery(props.worldId)
  const [version, setVersion] = useState(0)
  if (!data) return error ? <ProblemAlert error={error} /> : <p className={styles.muted}>Loading moments...</p>
  return (
    <>
      {/* a failed refetch keeps the list, and its unsaved edits, on screen */}
      <ProblemAlert error={error} />
      <MomentsList
        {...props}
        key={`${props.worldId}:${version}`}
        initial={data.map(fromServer)}
        onReload={() => {
          void refetch().then(() => setVersion((v) => v + 1))
        }}
      />
    </>
  )
}
