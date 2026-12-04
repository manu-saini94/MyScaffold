import { useId, useState } from 'react'
import type { DraftIssue, SceneDraft } from './sceneDraft'
import styles from './Admin.module.scss'
import scenes from './Scenes.module.scss'

const where = (issue: DraftIssue) => (issue.path ? issue.path : 'whole definition')

/**
 * The definition as JSON, in two-way sync with the form (sceneDraft.ts). Its schema errors are listed under it, tied to
 * the textarea by aria-describedby; while there are any, the form above holds still and saving waits.
 */
export function JsonEditor<D>({ draft }: { draft: SceneDraft<D> }) {
  const id = useId()
  const hintId = `${id}-hint`
  const issuesId = `${id}-issues`
  const issues = draft.jsonIssues
  const [open, setOpen] = useState(false)
  return (
    <details className={styles.picker} open={open || issues.length > 0} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Advanced JSON</summary>
      <div className={`${styles.field} ${scenes.jsonBox}`}>
        <label htmlFor={id}>Definition</label>
        <span id={hintId} className={styles.muted}>
          Edits here update the form once they are valid. Same rules as the server: unknown fields are errors.
        </span>
        <textarea
          id={id}
          className={scenes.json}
          spellCheck={false}
          value={draft.text}
          aria-invalid={issues.length > 0}
          aria-describedby={issues.length > 0 ? `${hintId} ${issuesId}` : hintId}
          onChange={(e) => draft.setText(e.target.value)}
        />
        {/* always in the page, so a screen reader hears the issues as they arrive */}
        <ul id={issuesId} className={scenes.issues} aria-live="polite" data-json-issues="">
          {issues.map((issue, i) => (
            <li key={`${issue.path}-${i}`} className={styles.fieldError}>
              <code>{where(issue)}</code>: {issue.message}
            </li>
          ))}
        </ul>
      </div>
    </details>
  )
}
