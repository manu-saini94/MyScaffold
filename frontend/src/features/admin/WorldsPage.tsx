import { NavLink, Route, Routes, useParams } from 'react-router-dom'
import { useListWorldsQuery, useReorderWorldsMutation } from '../../services/adminApi'
import { move } from './momentsModel'
import { ProblemAlert } from './ui'
import { WorldEditor } from './WorldEditor'
import styles from './Admin.module.scss'
import own from './ChapterEditor.module.scss'

function EditById() {
  const { id } = useParams()
  const { data: worlds, error } = useListWorldsQuery()
  // a failed refetch keeps the open editor (and its unsaved edits); the list beside it shows the error
  if (!worlds) return error ? <ProblemAlert error={error} /> : <p className={styles.muted}>Loading chapter...</p>
  const world = worlds.find((w) => w.id === id)
  if (!world) return <p role="alert" className={styles.alert}>That chapter does not exist.</p>
  return <WorldEditor key={world.id} world={world} />
}

export function WorldsPage() {
  const { data: worlds, error } = useListWorldsQuery()
  const [reorder, reordering] = useReorderWorldsMutation()
  const shift = (from: number, to: number) => {
    if (worlds) void reorder(move(worlds, from, to).map((w) => w.id))
  }

  return (
    <section className={styles.page} aria-labelledby="worlds-h">
      <h1 id="worlds-h">Chapters</h1>
      <div className={`${styles.split} ${own.chapterSplit}`}>
        <nav aria-label="Chapters" className={own.chapterList}>
          <NavLink to="/admin/worlds/new" className={styles.btn} end>
            New chapter
          </NavLink>
          <ProblemAlert error={error ?? reordering.error} />
          <ul className={own.chapterRows}>
            {worlds?.map((w, i) => (
              <li key={w.id} className={own.chapterRow}>
                <NavLink to={`/admin/worlds/${w.id}`} className={`${styles.listLink} ${own.chapterLink}`} title={w.title}>
                  <span className={own.chapterName}>{w.title}</span>{' '}
                  <span className={`${styles.muted} ${own.chapterMeta}`}>
                    {w.published ? '' : '(draft) '}
                    {w.kind === 'VIDEO' ? (w.videoCount ?? 0) : w.momentCount}{' '}
                    <span className={own.chapterUnit}>{w.kind === 'VIDEO' ? 'videos' : 'photos'}</span>
                  </span>
                </NavLink>
                <button type="button" className={styles.btnGhost} aria-label={`Move ${w.title} up`} title="Move up" disabled={i === 0 || reordering.isLoading} onClick={() => shift(i, i - 1)}>
                  ↑
                </button>
                <button type="button" className={styles.btnGhost} aria-label={`Move ${w.title} down`} title="Move down" disabled={i === worlds.length - 1 || reordering.isLoading} onClick={() => shift(i, i + 1)}>
                  ↓
                </button>
              </li>
            ))}
          </ul>
          {worlds?.length === 0 && <p className={styles.muted}>No chapters yet.</p>}
        </nav>
        <Routes>
          <Route index element={<p className={styles.muted}>Choose a chapter, or create a new one.</p>} />
          <Route path="new" element={<WorldEditor key="new" />} />
          <Route path=":id" element={<EditById />} />
        </Routes>
      </div>
    </section>
  )
}
