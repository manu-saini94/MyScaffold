import type { KeptNotice } from './useTestDraft'
import styles from './DraftNotice.module.scss'

const TEXT = {
  restored: 'Your unsaved draft from earlier in this tab was restored. It is not saved yet.',
  discarded: 'An older unsaved draft was discarded because the saved version changed.',
  unreadable: 'An unsaved draft from earlier in this tab could not be read and was discarded.',
}

/** Says what became of the draft the tab kept, so edits never appear or vanish without a word. */
export function DraftNotice({ notice }: { notice: KeptNotice }) {
  if (!notice) return null
  return (
    <p role="status" className={styles.notice}>
      {TEXT[notice]}
    </p>
  )
}
