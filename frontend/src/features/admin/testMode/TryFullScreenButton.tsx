import styles from '../Admin.module.scss'

/** Opens the full-screen test from an editor. Type "button": it never submits the editor's form. */
export function TryFullScreenButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={styles.btnGhost} onClick={onClick}>
      Try it full screen
    </button>
  )
}
