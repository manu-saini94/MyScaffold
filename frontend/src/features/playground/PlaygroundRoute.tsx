import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useGetAdminMeQuery } from '../../services/adminApi'
import { useListLayoutsQuery, useListThemesQuery } from '../../services/scenesApi'
import { useSamplePhotos } from '../admin/samplePhotos'
import { SelectField } from '../admin/sceneControls'
import { errorStatus } from '../admin/problem'
import type { AdminLayout, AdminTheme } from '../admin/types'
import { Field } from '../admin/ui'
import type { PreviewScene } from '../scenes/preview/ChapterSample'
import { ScenePreview } from '../scenes/preview/ScenePreview'
import { EASING_IDS, SCENE_TRANSITION_IDS, TRANSITION_MS_MAX, TRANSITION_MS_MIN } from '../scenes/theme/schema'
import { WALLPAPER_IDS, WALLPAPERS, type WallpaperId } from '../scenes/wallpapers/catalog'
import { transitionLabel } from '../worlds/transitions/registry'
import styles from '../admin/Admin.module.scss'
import scenes from '../admin/Scenes.module.scss'

const GOOGLE_LOGIN = '/oauth2/authorization/google?from=playground'

interface Pick {
  themeId: string
  layoutId: string
  wallpaper: WallpaperId | ''
}

function ScenePick({ title, value, themes, layouts, onChange }: { title: string; value: Pick; themes: AdminTheme[]; layouts: AdminLayout[]; onChange: (p: Pick) => void }) {
  return (
    <fieldset className={`${styles.panel} ${scenes.section}`} aria-label={title}>
      <legend className={scenes.sectionTitle}>{title}</legend>
      <SelectField
        label="Theme"
        value={value.themeId}
        options={themes.map((t) => t.id)}
        empty="No theme (the plain look)"
        describe={(id) => themes.find((t) => t.id === id)?.name ?? id}
        onChange={(themeId) => onChange({ ...value, themeId })}
      />
      <SelectField
        label="Layout"
        value={value.layoutId}
        options={layouts.map((l) => l.id)}
        empty="Default (gallery wall)"
        describe={(id) => layouts.find((l) => l.id === id)?.name ?? id}
        onChange={(layoutId) => onChange({ ...value, layoutId })}
      />
      <SelectField
        label="Wallpaper"
        value={value.wallpaper}
        options={WALLPAPER_IDS}
        empty="None (the theme's background)"
        describe={(id) => WALLPAPERS[id].label}
        onChange={(wallpaper) => onChange({ ...value, wallpaper })}
      />
    </fieldset>
  )
}

function sceneOf(themes: AdminTheme[], layouts: AdminLayout[], pick: Pick, title: string): PreviewScene {
  return {
    theme: themes.find((t) => t.id === pick.themeId)?.definition ?? null,
    layout: layouts.find((l) => l.id === pick.layoutId)?.definition ?? null,
    title,
    wallpaper: pick.wallpaper || null,
  }
}

/** The admin's bench: any transition between any two theme + layout pairs, on a sample chapter of library photos. */
function Bench() {
  const { data: themes = [] } = useListThemesQuery()
  const { data: layouts = [] } = useListLayoutsQuery()
  const photos = useSamplePhotos()
  const [from, setFrom] = useState<Pick>({ themeId: '', layoutId: '', wallpaper: '' })
  const [to, setTo] = useState<Pick>({ themeId: '', layoutId: '', wallpaper: '' })
  const [transitionIn, setTransitionIn] = useState<(typeof SCENE_TRANSITION_IDS)[number] | ''>('')
  const [ms, setMs] = useState('')
  const [easing, setEasing] = useState<(typeof EASING_IDS)[number] | ''>('')

  const fromScene = useMemo(() => sceneOf(themes, layouts, from, 'From'), [themes, layouts, from])
  const toScene = useMemo(() => sceneOf(themes, layouts, to, 'To'), [themes, layouts, to])
  const transition = useMemo(
    () => ({ transitionIn: transitionIn || null, transitionMs: ms ? Number(ms) : null, transitionEasing: easing || null }),
    [transitionIn, ms, easing],
  )
  const msValid = !ms || (Number(ms) >= TRANSITION_MS_MIN && Number(ms) <= TRANSITION_MS_MAX)

  return (
    <div className={scenes.editor}>
      <div className={scenes.form}>
        <ScenePick title="From" value={from} themes={themes} layouts={layouts} onChange={setFrom} />
        <ScenePick title="To" value={to} themes={themes} layouts={layouts} onChange={setTo} />
        <div className={`${styles.panel} ${styles.formGrid}`}>
          <SelectField
            label="Transition"
            value={transitionIn}
            options={SCENE_TRANSITION_IDS}
            describe={transitionLabel}
            empty="The To theme's default"
            onChange={setTransitionIn}
          />
          <Field label="Duration (ms)" error={msValid ? undefined : `${TRANSITION_MS_MIN} to ${TRANSITION_MS_MAX}.`} hint="Empty uses the theme's.">
            {(p) => <input {...p} type="number" min={TRANSITION_MS_MIN} max={TRANSITION_MS_MAX} step={100} value={ms} onChange={(e) => setMs(e.target.value)} />}
          </Field>
          <SelectField label="Easing" value={easing} options={EASING_IDS} empty="Default" onChange={setEasing} />
        </div>
        {photos.length === 0 && <p className={styles.muted}>Import photos to see the layouts with your own pictures.</p>}
      </div>
      <div className={scenes.aside}>
        <ScenePreview label="Playground preview" scene={toScene} from={fromScene} photos={photos} transition={msValid ? transition : { ...transition, transitionMs: null }} />
      </div>
    </div>
  )
}

/**
 * /playground, admin only: the client asks who is signed in first and shows nothing of the bench otherwise; the server
 * serves this route to the admin only (SecurityConfig) and its data comes from /api/admin/**. Replaces the old
 * dev-only /worlds-playground.
 */
export default function PlaygroundRoute() {
  const { data: me, error, isLoading } = useGetAdminMeQuery()
  const status = errorStatus(error)
  return (
    <main className={styles.root} data-font-scope="plain">
      <section className={styles.page} aria-labelledby="playground-h">
        <h1 id="playground-h">Transition playground</h1>
        {isLoading && <p role="status">Checking sign-in...</p>}
        {!isLoading && !me && (
          <div className={styles.panel}>
            <p>{status === 401 || status === 403 ? 'The playground is for the admin.' : 'Cannot reach the server.'}</p>
            <p>
              <a className={styles.btn} href={GOOGLE_LOGIN}>
                Sign in with Google
              </a>
            </p>
          </div>
        )}
        {me && (
          <>
            <p>
              <Link to="/admin">Back to the admin</Link>
            </p>
            <Bench />
          </>
        )}
      </section>
    </main>
  )
}
