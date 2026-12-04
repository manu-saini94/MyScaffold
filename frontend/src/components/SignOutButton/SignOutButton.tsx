import { useSignOutMutation } from '../../services/authApi'
import styles from './SignOutButton.module.scss'

/** Icon-only sign-out beside the theme toggle. On success the session locks and SessionGate sends the viewer to /login. */
export function SignOutButton() {
  const [signOut, { isLoading }] = useSignOutMutation()

  return (
    <div className={styles.pill}>
      <button
        type="button"
        className={styles.button}
        aria-label="Sign out"
        title="Sign out"
        disabled={isLoading}
        onClick={() => void signOut()}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path
            d="M14 4.5h3.5A1.5 1.5 0 0 1 19 6v12a1.5 1.5 0 0 1-1.5 1.5H14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10 8l-4 4 4 4M6 12h9"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  )
}
