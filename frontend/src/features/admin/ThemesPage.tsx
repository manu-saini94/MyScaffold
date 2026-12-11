import { Link, Route, Routes, useParams } from 'react-router-dom'
import {
  useDeleteThemeMutation,
  useDuplicateThemeMutation,
  useGetThemeQuery,
  useListThemesQuery,
  useResetThemeMutation,
} from '../../services/scenesApi'
import { LiveThumb } from '../scenes/preview/LiveThumb'
import type { SamplePhoto } from '../scenes/preview/sampleChapter'
import { useSamplePhotos } from './samplePhotos'
import { SceneCard, type SceneActions } from './SceneCard'
import { ThemeEditor } from './ThemeEditor'
import { BuiltInTrial } from './testMode/BuiltInTrial'
import { ProblemAlert } from './ui'
import type { AdminTheme } from './types'
import styles from './Admin.module.scss'
import scenes from './Scenes.module.scss'

const BASE = '/admin/themes'
const MODES = ['light', 'dark'] as const

function useThemeActions(): SceneActions {
  const [duplicate] = useDuplicateThemeMutation()
  const [reset] = useResetThemeMutation()
  const [remove] = useDeleteThemeMutation()
  return {
    duplicate: (id) => duplicate({ id }).unwrap(),
    reset: (id) => reset(id).unwrap(),
    remove: (id) => remove(id).unwrap(),
  }
}

/** A theme's two looks, side by side: light, then dark (one live slot for both). */
function ThemeThumbs({ theme, photos }: { theme: AdminTheme; photos: readonly SamplePhoto[] }) {
  const scene = { theme: theme.definition, layout: null, title: theme.name }
  return (
    <div className={scenes.single}>
      <LiveThumb scene={scene} photos={photos} modes={MODES} />
    </div>
  )
}

function ThemeGrid() {
  const { data: themes, error, isLoading } = useListThemesQuery()
  const photos = useSamplePhotos()
  const actions = useThemeActions()
  return (
    <>
      <p className={styles.muted}>
        A chapter&apos;s look in light and in dark. Built-in themes are read-only: duplicate one to make your own.
      </p>
      {isLoading && <p role="status">Loading themes...</p>}
      <ProblemAlert error={error} />
      <ul className={scenes.cards}>
        {themes?.map((t) => (
          <SceneCard key={t.id} scene={t} noun="theme" base={BASE} actions={actions} thumb={<ThemeThumbs theme={t} photos={photos} />} />
        ))}
      </ul>
    </>
  )
}

function EditTheme() {
  const { id = '' } = useParams()
  const { data: theme, error } = useGetThemeQuery(id)
  const [duplicate, duplication] = useDuplicateThemeMutation()
  if (error) return <ProblemAlert error={error} />
  if (!theme) return <p role="status">Loading theme...</p>
  if (theme.builtIn) {
    return (
      <div className={styles.panel}>
        <h2>{theme.name}</h2>
        <p>Built-in themes are read-only. Duplicate it to edit your own copy.</p>
        <p>
          <button type="button" className={styles.btn} disabled={duplication.isLoading} onClick={() => void duplicate({ id: theme.id })}>
            Duplicate
          </button>{' '}
          <BuiltInTrial
            title={`Theme: ${theme.name}`}
            overrides={{ theme: { id: theme.id, name: theme.name, definition: theme.definition } }}
            busy={duplication.isLoading}
            onCopy={() => void duplicate({ id: theme.id })}
          />
        </p>
        {duplication.data && <Link to={`${BASE}/${encodeURIComponent(duplication.data.id)}`}>Edit {duplication.data.name}</Link>}
        <ProblemAlert error={duplication.error} />
      </div>
    )
  }
  return <ThemeEditor key={theme.id} theme={theme} />
}

/** /admin/themes: the grid of every theme, and /admin/themes/:id, the editor of a custom one. */
export function ThemesPage() {
  return (
    <section className={styles.page} aria-labelledby="themes-h">
      <h1 id="themes-h">Themes</h1>
      <Routes>
        <Route index element={<ThemeGrid />} />
        <Route
          path=":id"
          element={
            <>
              <Link className={scenes.back} to={BASE}>
                Back to all themes
              </Link>
              <EditTheme />
            </>
          }
        />
      </Routes>
    </section>
  )
}
