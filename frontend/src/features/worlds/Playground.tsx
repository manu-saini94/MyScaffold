import { useRef, useState } from 'react'
import { TRANSITIONS } from './transitions/registry'
import { TRANSITION_IDS } from './transitions/types'
import { WorldStage, type StageHandle } from './WorldStage'
import { JOURNEY_WORLDS, worldById } from './worlds.config'
import styles from './Worlds.module.scss'

const AUTO = 'auto'

/**
 * /worlds-playground (dev builds with the flag only): run any transition between any two worlds, tune its length,
 * simulate reduced motion, replay.
 */
export default function Playground() {
  const stage = useRef<StageHandle>(null)
  const [fromId, setFromId] = useState(JOURNEY_WORLDS[0]!.id)
  const [toId, setToId] = useState(JOURNEY_WORLDS[1]!.id)
  const [transition, setTransition] = useState<string>(AUTO)
  const [duration, setDuration] = useState(1200)
  const [reduced, setReduced] = useState(false)
  const [busy, setBusy] = useState(false)

  const play = () => {
    const from = worldById(fromId)
    const to = worldById(toId)
    if (!from || !to || !stage.current) return
    stage.current.reset(from)
    // let the reset world paint once, so the effect starts from a settled frame
    requestAnimationFrame(() => {
      void stage.current?.go(to, { transition: transition === AUTO ? undefined : transition, duration, reducedMotion: reduced })
    })
  }

  return (
    <main className={styles.journey}>
      <WorldStage initial={JOURNEY_WORLDS[0]!} handle={stage} onBusy={setBusy} />
      <form
        className={styles.panel}
        aria-label="Transition playground"
        onSubmit={(e) => {
          e.preventDefault()
          play()
        }}
      >
        <label>
          From
          <select value={fromId} onChange={(e) => setFromId(e.target.value)}>
            {JOURNEY_WORLDS.map((w) => (
              <option key={w.id} value={w.id}>
                {w.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          To
          <select value={toId} onChange={(e) => setToId(e.target.value)}>
            {JOURNEY_WORLDS.map((w) => (
              <option key={w.id} value={w.id} disabled={w.id === fromId}>
                {w.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Transition
          <select value={transition} onChange={(e) => setTransition(e.target.value)}>
            <option value={AUTO}>World default</option>
            {TRANSITION_IDS.map((id) => (
              <option key={id} value={id}>
                {TRANSITIONS[id].label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Duration {duration} ms
          <input type="range" min={200} max={4000} step={100} value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
        </label>
        <label className={styles.check}>
          <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} /> Reduced motion
        </label>
        <button type="submit" disabled={busy || fromId === toId}>
          {busy ? 'Playing…' : 'Play / replay'}
        </button>
      </form>
    </main>
  )
}
