import { useSearchParams } from 'react-router-dom'
import { Rose } from '../../components/Rose/Rose'
import { useGetAuthStatusQuery } from '../../services/authApi'
import { UnlockScreen } from '../unlock/UnlockScreen'
import styles from './LoginScreen.module.scss'

/** The server-side Google login (registration `google`: openid, email, profile). A full page load, not a fetch. */
export const GOOGLE_SIGN_IN_URL = '/oauth2/authorization/google'
/** `?switch` asks Google for its account chooser (the server adds prompt=select_account). */
const SWITCH_MARKER = 'switch'

/** Google's four-colour "G" (brand mark, so its colours are fixed rather than themed). */
function GoogleMark() {
  return (
    <span className={styles.mark} aria-hidden="true">
      <svg viewBox="0 0 48 48" width="20" height="20">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
    </span>
  )
}

function SignIn({ failed, switchAccount }: { failed: boolean; switchAccount: boolean }) {
  return (
    <main className={styles.screen}>
      <section className={styles.card} aria-labelledby="login-title">
        <Rose variant="bloom" size={56} className={styles.crest} />
        <p className={styles.eyebrow}>A private place</p>
        <h1 id="login-title" className={styles.title}>
          Welcome in
        </h1>
        <p className={styles.lede}>Sign in with the Google account you were invited with.</p>
        {failed && (
          <p className={styles.error} role="alert">
            Google sign-in did not finish. Please try again.
          </p>
        )}
        <a className={styles.google} href={switchAccount ? `${GOOGLE_SIGN_IN_URL}?${SWITCH_MARKER}` : GOOGLE_SIGN_IN_URL}>
          <GoogleMark />
          Sign in with Google
        </a>
        <p className={styles.fine}>Only invited accounts can come in.</p>
      </section>
    </main>
  )
}

/**
 * /login. Signed out: one "Sign in with Google" button. Signed in with the question pending: the same screen asks
 * the shared question (the unlock step, with its hints and bloom). SessionGate sends everyone else onwards.
 */
export function LoginScreen() {
  const { data } = useGetAuthStatusQuery()
  const [params] = useSearchParams()
  // Stays on the question once signed in, also while the bloom plays after a correct answer.
  if (data?.signedIn) return <UnlockScreen eyebrow={data.name ? `Hi ${data.name}, just one question` : undefined} />
  return <SignIn failed={params.has('error')} switchAccount={params.has(SWITCH_MARKER)} />
}
