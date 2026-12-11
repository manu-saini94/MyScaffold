import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import type { World } from '../../types/world'
import { Hero } from './Hero'
import { LoadFailed } from './LoadFailed'
import { OrbField } from './OrbField'
import { useChapterSection, type Section } from './useChapterSection'
import { useWorldList } from './useWorlds'
import styles from './Launcher.module.scss'

const SECTIONS: readonly { id: Section; label: string }[] = [
  { id: 'PHOTO', label: 'Photo memories' },
  { id: 'VIDEO', label: 'Video memories' },
]

/** The home: hero title near the top, the worlds scattered as photo orbs below (photo and video chapters apart). `active` is false while a world is open. */
export function Launcher({ active }: { active: boolean }) {
  const { worlds, isError, refetch, appTitle, tagline } = useWorldList()
  const navigate = useNavigate()
  const onOpen = useCallback((w: World) => void navigate(`/world/${w.slug}`), [navigate])
  const { section, shown, choice, pick } = useChapterSection(worlds)

  return (
    <main className={styles.launcher} data-home-layer>
      <Hero title={appTitle} tagline={tagline} />
      {choice && !isError && (
        <div className={styles.sections} role="group" aria-label="Kind of memories" inert={!active}>
          {SECTIONS.map((s) => (
            <button key={s.id} type="button" className={styles.section} aria-pressed={section === s.id} onClick={() => pick(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
      )}
      {isError ? <LoadFailed onRetry={refetch} /> : <OrbField worlds={shown} active={active} onOpen={onOpen} />}
    </main>
  )
}
