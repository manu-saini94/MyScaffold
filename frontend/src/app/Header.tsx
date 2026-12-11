import { Link } from 'react-router-dom'
import { SignOutButton } from '../components/SignOutButton/SignOutButton'
import { SoundToggle } from '../components/SoundToggle/SoundToggle'
import { ThemeToggle } from '../components/ThemeToggle/ThemeToggle'
import { useGetAuthStatusQuery } from '../services/authApi'
import styles from './Header.module.scss'

/** App chrome over the home and worlds. The "Anvi ❤ Manu" title lives in the home hero (features/launcher/Hero). */
export function Header() {
  const { data } = useGetAuthStatusQuery()
  return (
    <header className={styles.header}>
      {data?.admin && (
        <Link className={styles.admin} to="/admin">
          Admin
        </Link>
      )}
      <SoundToggle />
      <ThemeToggle />
      <SignOutButton />
    </header>
  )
}
