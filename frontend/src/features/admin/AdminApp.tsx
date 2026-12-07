import { useId, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { useGetAdminMeQuery } from '../../services/adminApi'
import { ImportPage } from './ImportPage'
import { LayoutsPage } from './LayoutsPage'
import { LettersPage } from './LettersPage'
import { LibraryPage } from './LibraryPage'
import { SettingsPage } from './SettingsPage'
import { ThemesPage } from './ThemesPage'
import { WorldsPage } from './WorldsPage'
import { errorStatus } from './problem'
import { useAdminSignOutMutation } from './sessionApi'
import styles from './Admin.module.scss'

/** `from` makes the server bring the admin back here after Google (otherwise the sign-in ends on the home page). */
const GOOGLE_LOGIN = '/oauth2/authorization/google?from=admin'

/** The sidebar's groups. "Chapters" is the label only: the routes and the API keep the world name. */
const SECTIONS = [
  {
    title: 'Content',
    links: [
      ['/admin/import', 'Import'],
      ['/admin/library', 'Library'],
      ['/admin/worlds', 'Chapters'],
      ['/admin/letters', 'Letters'],
    ],
  },
  {
    title: 'Look',
    links: [
      ['/admin/themes', 'Themes'],
      ['/admin/layouts', 'Layouts'],
      ['/playground', 'Playground'],
    ],
  },
  { title: 'System', links: [['/admin/settings', 'Settings']] },
] as const

/** A sidebar beside the page; on a phone, a top bar whose Menu button opens the same links. */
function Sidebar({ who }: { who: string }) {
  const [signOut, signingOut] = useAdminSignOutMutation()
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const id = useId()

  return (
    <header
      className={styles.bar}
      data-open={open || undefined}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return
        setOpen(false)
        toggle.current?.focus()
      }}
    >
      <div className={styles.barTop}>
        <span className={styles.brand}>Our Story admin</span>
        <button
          ref={toggle}
          type="button"
          className={`${styles.btnGhost} ${styles.menuToggle}`}
          aria-expanded={open}
          aria-controls={`${id}-menu`}
          onClick={() => setOpen(!open)}
        >
          Menu
        </button>
      </div>
      <div
        id={`${id}-menu`}
        className={styles.menu}
        onClick={(e) => {
          if ((e.target as Element).closest('a')) setOpen(false)
        }}
      >
        <nav className={styles.nav} aria-label="Admin sections">
          {SECTIONS.map(({ title, links }) => (
            <div key={title} className={styles.navGroup} role="group" aria-labelledby={`${id}-${title}`}>
              <span id={`${id}-${title}`} className={styles.navTitle}>
                {title}
              </span>
              {links.map(([to, label]) => (
                <NavLink key={to} to={to}>
                  {label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className={styles.barFoot}>
          <Link className={styles.btnGhost} to="/">
            View site
          </Link>
          <span className={styles.who}>{who}</span>
          <button type="button" className={styles.btnGhost} disabled={signingOut.isLoading} onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </div>
    </header>
  )
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className={styles.root} data-font-scope="plain">
      <div className={styles.center}>
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  )
}

/** The admin app, mounted at /admin/*. A Google session, not a viewer session: it has its own sign-in states. */
export default function AdminApp() {
  const { data: me, error, isLoading, refetch } = useGetAdminMeQuery()

  if (isLoading) return <Notice title="Admin"><p role="status">Checking sign-in...</p></Notice>
  if (!me || errorStatus(error) === 401) {
    const status = errorStatus(error)
    // 401: no session. 403: a viewer's Google session (accounts on neither allowlist are signed out at login and
    // sent to /private), so both mean "not signed in with Google as admin".
    if (status === 401 || status === 403)
      return (
        <Notice title="Admin sign-in">
          {status === 403 && <p className={styles.muted}>You're viewing as a guest.</p>}
          <p>Sign in with the admin Google account to curate the gallery.</p>
          <p>
            <a className={styles.btn} href={GOOGLE_LOGIN}>
              Sign in with Google
            </a>
          </p>
        </Notice>
      )
    return (
      <Notice title="Admin">
        <p role="alert">Cannot reach the server.</p>
        <p>
          <button type="button" className={styles.btn} onClick={() => void refetch()}>
            Try again
          </button>
        </p>
      </Notice>
    )
  }

  return (
    <div className={`${styles.root} ${styles.shell}`} data-font-scope="plain">
      <Sidebar who={me.name ?? me.email} />
      <main className={styles.content}>
        <Routes>
          <Route index element={<Navigate to="import" replace />} />
          <Route path="import" element={<ImportPage />} />
          <Route path="library" element={<LibraryPage />} />
          <Route path="worlds/*" element={<WorldsPage />} />
          <Route path="themes/*" element={<ThemesPage />} />
          <Route path="layouts/*" element={<LayoutsPage />} />
          <Route path="letters" element={<LettersPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/admin/import" replace />} />
        </Routes>
      </main>
    </div>
  )
}
