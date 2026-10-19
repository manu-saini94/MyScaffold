import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useGetWorldQuery } from '../../services/experienceApi'
import { MusicToggle } from '../world/MusicToggle'
import { useWorldMusic } from '../world/useWorldMusic'
import { WorldCardRow } from './WorldCardRow'
import { WorldStage, type StageHandle } from './WorldStage'
import { JOURNEY_WORLDS, neighbourOf, type JourneyWorld } from './worlds.config'
import styles from './Worlds.module.scss'

const SWIPE_PX = 60

/** Music of the world on screen: its override, else its source world's, else silence (intro scenes). */
function useJourneyMusic(world: JourneyWorld) {
  const { data } = useGetWorldQuery(world.source ?? '', { skip: !world.source || !!world.music })
  const fromSource = data && !data.locked ? data.musicUrl : data ? null : undefined
  useWorldMusic(world.music ?? (world.source ? fromSource : null))
}

/**
 * /journey: the worlds one after another on a full-screen stage, a card row to pick any of them. Arrows (outside the
 * row) and sideways swipes go to the next/previous world; Escape goes home. Its own lazy chunk, behind the flag.
 */
export default function JourneyRoute() {
  const stage = useRef<StageHandle>(null)
  const navigate = useNavigate()
  const [current, setCurrent] = useState<JourneyWorld>(JOURNEY_WORLDS[0]!)
  const [busy, setBusy] = useState(false)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  useJourneyMusic(current)

  const step = (dir: 1 | -1) => void stage.current?.go(neighbourOf(current.id, dir))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === 'Escape') navigate('/')
      else if (e.key === 'ArrowRight') void stage.current?.go(neighbourOf(current.id, 1))
      else if (e.key === 'ArrowLeft') void stage.current?.go(neighbourOf(current.id, -1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current, navigate])

  const onPointerDown = (e: PointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY }
  }
  const onPointerUp = (e: PointerEvent) => {
    const start = swipe.current
    swipe.current = null
    if (!start) return
    const dx = e.clientX - start.x
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - start.y) * 1.5) step(dx < 0 ? 1 : -1)
  }

  return (
    <main className={styles.journey}>
      <div className={styles.swipeZone} onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => (swipe.current = null)}>
        <WorldStage initial={JOURNEY_WORLDS[0]!} handle={stage} onChange={setCurrent} onBusy={setBusy} />
      </div>
      <header className={styles.bar}>
        <Link to="/" className={styles.home}>
          <span aria-hidden="true">←</span> Home
        </Link>
        <MusicToggle />
      </header>
      <WorldCardRow worlds={JOURNEY_WORLDS} currentId={current.id} disabled={busy} onSelect={(world, origin) => void stage.current?.go(world, { origin })} />
    </main>
  )
}
