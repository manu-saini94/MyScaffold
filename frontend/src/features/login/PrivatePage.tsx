import { Link } from 'react-router-dom'
import { Rose } from '../../components/Rose/Rose'
import styles from './LoginScreen.module.scss'

/** /private: where the server sends a Google account that is not on the allowlist (already signed out again). */
export function PrivatePage() {
  return (
    <main className={styles.screen}>
      <section className={styles.card} aria-labelledby="private-title">
        <Rose variant="sprig" size={48} className={styles.crest} />
        <p className={styles.eyebrow}>Private</p>
        <h1 id="private-title" className={styles.title}>
          This space is private
        </h1>
        <p className={styles.lede}>
          That Google account is not on the guest list, so nothing here was shared with it. If you were invited with a
          different account, try again with that one.
        </p>
        <Link className={styles.back} to="/login?switch">
          Try another account
        </Link>
      </section>
    </main>
  )
}
