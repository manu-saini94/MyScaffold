import { forwardRef, useId, useState, type ReactNode } from 'react'
import type { Mode } from '../../../themes/registry'
import { ConfirmButton } from '../ui'
import styles from './FullScreenTest.module.scss'

export interface ChapterOption {
  key: string
  label: string
}

interface TestDrawerProps {
  title: string
  mode: Mode
  onMode: (mode: Mode) => void
  chapters: readonly ChapterOption[]
  chapter: string
  onChapter: (key: string) => void
  applyLabel: string
  applying: boolean
  /** Why Apply cannot be used right now; it is off while this is set. */
  applyBlocked?: string | null
  /** What Apply does to the saved site, in one sentence (the drawer says so before the click). */
  applyNote: ReactNode
  onApply: () => void
  onDiscard: () => void
  onBack: () => void
}

const MODES: readonly [Mode, string][] = [
  ['light', 'Light'],
  ['dark', 'Dark'],
]

/**
 * The test's controls: a side drawer on a wide screen, a bottom sheet on a phone. It can fold down to its title bar so
 * the chapter shows whole. The heading takes focus when the test opens (the ref).
 */
export const TestDrawer = forwardRef<HTMLHeadingElement, TestDrawerProps>(function TestDrawer(
  { title, mode, onMode, chapters, chapter, onChapter, applyLabel, applying, applyBlocked, applyNote, onApply, onDiscard, onBack },
  heading,
) {
  const [open, setOpen] = useState(true)
  const id = useId()
  const modeLabel = `${id}-mode`
  return (
    <aside className={styles.drawer} aria-label="Test controls" data-open={open || undefined}>
      <div className={styles.drawerHead}>
        <h2 ref={heading} tabIndex={-1} className={styles.drawerTitle}>
          {title}
        </h2>
        <button type="button" className={styles.ghost} aria-expanded={open} aria-controls={`${id}-body`} onClick={() => setOpen(!open)}>
          {open ? 'Hide controls' : 'Show controls'}
        </button>
      </div>
      <div id={`${id}-body`} className={styles.drawerBody} hidden={!open}>
        <div className={styles.group}>
          <span id={modeLabel} className={styles.label}>
            Show in
          </span>
          <span role="group" aria-labelledby={modeLabel} className={styles.segment}>
            {MODES.map(([value, text]) => (
              <button key={value} type="button" aria-pressed={mode === value} className={styles.ghost} onClick={() => onMode(value)}>
                {text}
              </button>
            ))}
          </span>
        </div>
        <label className={styles.group}>
          <span className={styles.label}>Chapter</span>
          <select className={styles.select} value={chapter} onChange={(e) => onChapter(e.target.value)}>
            {chapters.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <p className={styles.note}>{applyNote}</p>
        {applyBlocked && (
          <p id={`${id}-blocked`} className={styles.note} role="status">
            {applyBlocked}
          </p>
        )}
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.primary}
            disabled={applying || !!applyBlocked}
            aria-describedby={applyBlocked ? `${id}-blocked` : undefined}
            onClick={onApply}
          >
            {applying ? 'Applying...' : applyLabel}
          </button>
          <button type="button" className={styles.ghost} onClick={onBack}>
            Back to editor
          </button>
          <ConfirmButton label="Discard changes" confirmLabel="Yes, discard" onConfirm={onDiscard} />
        </div>
      </div>
    </aside>
  )
})
