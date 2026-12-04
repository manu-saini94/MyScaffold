import { useId, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { readAdminProblem } from './problem'
import { ConfirmButton, ProblemAlert } from './ui'
import type { AdminScene } from './types'
import styles from './Admin.module.scss'
import scenes from './Scenes.module.scss'

/** What a card can do; each resolves with the server's answer or rejects with the RTK error. */
export interface SceneActions {
  duplicate: (id: string) => Promise<AdminScene<unknown>>
  reset: (id: string) => Promise<unknown>
  remove: (id: string) => Promise<unknown>
}

interface SceneCardProps {
  scene: AdminScene<unknown>
  /** 'theme' or 'layout', for the labels. */
  noun: string
  /** Where the admin pages of this kind live: /admin/themes or /admin/layouts. */
  base: string
  thumb: ReactNode
  actions: SceneActions
}

/** A 409 scene-in-use, said plainly: which chapters still use it and what to do. */
export function inUseMessage(error: unknown, noun: string): string | null {
  const problem = readAdminProblem(error)
  if (problem?.code !== 'scene-in-use') return null
  const list = problem.usedBy.join(', ')
  return `This ${noun} is still used by ${problem.usedBy.length} chapter(s)${list ? `: ${list}` : ''}. Pick another ${noun} for them in Chapters first, then delete it.`
}

/**
 * One theme or layout in the grid: its live miniature, its name and kind, and its actions. Built-ins are read-only:
 * Duplicate makes an editable copy. A copy can be edited, reset to the built-in it came from, or deleted (refused
 * while a chapter uses it, with the reason shown here).
 */
export function SceneCard({ scene, noun, base, thumb, actions }: SceneCardProps) {
  const navigate = useNavigate()
  const titleId = useId()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [done, setDone] = useState('')

  const act = async (run: () => Promise<unknown>, after: (result: unknown) => void) => {
    setBusy(true)
    setError(null)
    setDone('')
    try {
      after(await run())
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  const duplicate = () =>
    act(
      () => actions.duplicate(scene.id),
      (copy) => void navigate(`${base}/${encodeURIComponent((copy as AdminScene<unknown>).id)}`),
    )
  const inUse = inUseMessage(error, noun)

  return (
    <li className={scenes.card} aria-labelledby={titleId}>
      {thumb}
      <div className={scenes.cardBody}>
        <h2 id={titleId} className={scenes.cardTitle}>
          {scene.name}
        </h2>
        <div className={scenes.badges}>
          <span className={scenes.badge}>{scene.builtIn ? 'Built-in' : 'Custom'}</span>
          {scene.basedOn && <span className={scenes.badge}>From {scene.basedOn}</span>}
          {scene.usedBy.length > 0 && <span className={scenes.badge}>Used by {scene.usedBy.length}</span>}
        </div>
        <div className={scenes.cardActions}>
          {!scene.builtIn && (
            <Link className={styles.btn} to={`${base}/${encodeURIComponent(scene.id)}`} aria-describedby={titleId}>
              Edit
            </Link>
          )}
          <button type="button" className={styles.btnGhost} disabled={busy} aria-describedby={titleId} onClick={() => void duplicate()}>
            Duplicate
          </button>
          {!scene.builtIn && scene.basedOn && (
            <ConfirmButton
              label="Reset"
              confirmLabel={`Yes, back to ${scene.basedOn}`}
              busy={busy}
              onConfirm={() => void act(() => actions.reset(scene.id), () => setDone(`Reset to ${scene.basedOn}.`))}
            />
          )}
          {!scene.builtIn && (
            <ConfirmButton
              label="Delete"
              confirmLabel={`Yes, delete ${scene.name}`}
              busy={busy}
              onConfirm={() => void act(() => actions.remove(scene.id), () => undefined)}
            />
          )}
        </div>
        {done && (
          <p role="status" className={styles.ok}>
            {done}
          </p>
        )}
        {inUse ? (
          <p role="alert" className={styles.alert}>
            {inUse}
          </p>
        ) : (
          <ProblemAlert error={error} />
        )}
      </div>
    </li>
  )
}
