import { Link, Route, Routes, useParams } from 'react-router-dom'
import {
  useDeleteLayoutMutation,
  useDuplicateLayoutMutation,
  useGetLayoutQuery,
  useListLayoutsQuery,
  useListThemesQuery,
  useResetLayoutMutation,
} from '../../services/scenesApi'
import { LiveThumb } from '../scenes/preview/LiveThumb'
import { LayoutEditor } from './LayoutEditor'
import { BuiltInTrial } from './testMode/BuiltInTrial'
import { useSamplePhotos } from './samplePhotos'
import { SceneCard, type SceneActions } from './SceneCard'
import { ProblemAlert } from './ui'
import styles from './Admin.module.scss'
import scenes from './Scenes.module.scss'

const BASE = '/admin/layouts'
/** The quiet built-in (the low-power fallback) dresses the layout miniatures, so the photos carry the card. */
const THUMB_THEME = 'minimal-blush'

function useLayoutActions(): SceneActions {
  const [duplicate] = useDuplicateLayoutMutation()
  const [reset] = useResetLayoutMutation()
  const [remove] = useDeleteLayoutMutation()
  return {
    duplicate: (id) => duplicate({ id }).unwrap(),
    reset: (id) => reset(id).unwrap(),
    remove: (id) => remove(id).unwrap(),
  }
}

function LayoutGrid() {
  const { data: layouts, error, isLoading } = useListLayoutsQuery()
  const { data: themes } = useListThemesQuery()
  const photos = useSamplePhotos()
  const actions = useLayoutActions()
  const theme = themes?.find((t) => t.id === THUMB_THEME)?.definition ?? null
  return (
    <>
      <p className={styles.muted}>How a chapter lays out its photos. Built-in layouts are read-only: duplicate one to tune its params.</p>
      {photos.length === 0 && <p className={styles.muted}>Import photos to see the layouts with your own pictures.</p>}
      {isLoading && <p role="status">Loading layouts...</p>}
      <ProblemAlert error={error} />
      <ul className={scenes.cards}>
        {layouts?.map((l) => (
          <SceneCard
            key={l.id}
            scene={l}
            noun="layout"
            base={BASE}
            actions={actions}
            thumb={
              <div className={scenes.single}>
                <LiveThumb scene={{ theme, layout: l.definition, title: l.name }} photos={photos} withLayout />
              </div>
            }
          />
        ))}
      </ul>
    </>
  )
}

function EditLayout() {
  const { id = '' } = useParams()
  const { data: layout, error } = useGetLayoutQuery(id)
  const [duplicate, duplication] = useDuplicateLayoutMutation()
  if (error) return <ProblemAlert error={error} />
  if (!layout) return <p role="status">Loading layout...</p>
  if (layout.builtIn) {
    return (
      <div className={styles.panel}>
        <h2>{layout.name}</h2>
        <p>Built-in layouts are read-only. Duplicate it to edit your own copy.</p>
        <p>
          <button type="button" className={styles.btn} disabled={duplication.isLoading} onClick={() => void duplicate({ id: layout.id })}>
            Duplicate
          </button>{' '}
          <BuiltInTrial
            title={`Layout: ${layout.name}`}
            overrides={{ layout: { id: layout.id, name: layout.name, definition: layout.definition } }}
            busy={duplication.isLoading}
            onCopy={() => void duplicate({ id: layout.id })}
          />
        </p>
        {duplication.data && <Link to={`${BASE}/${encodeURIComponent(duplication.data.id)}`}>Edit {duplication.data.name}</Link>}
        <ProblemAlert error={duplication.error} />
      </div>
    )
  }
  return <LayoutEditor key={layout.id} layout={layout} />
}

/** /admin/layouts: every layout as a card, and /admin/layouts/:id, the editor of a custom one. */
export function LayoutsPage() {
  return (
    <section className={styles.page} aria-labelledby="layouts-h">
      <h1 id="layouts-h">Layouts</h1>
      <Routes>
        <Route index element={<LayoutGrid />} />
        <Route
          path=":id"
          element={
            <>
              <Link className={scenes.back} to={BASE}>
                Back to all layouts
              </Link>
              <EditLayout />
            </>
          }
        />
      </Routes>
    </section>
  )
}
