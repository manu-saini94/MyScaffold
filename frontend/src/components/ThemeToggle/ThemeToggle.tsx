import { flushSync } from 'react-dom'
import { useThemeLayers } from '../../features/theme/useThemeLayers'
import { prefersReducedMotion } from '../../hooks/useReducedMotion'
import { chooseMode } from '../../themes/layers'
import styles from './ThemeToggle.module.scss'

const REVEAL_MS = 650

function farthestCorner(x: number, y: number): number {
  return Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
}

/** Commits a theme change behind the circular View Transition reveal from `origin` (crossfade fallback). */
function reveal(origin: HTMLElement | null, commit: () => void): void {
  const root = document.documentElement
  if (prefersReducedMotion()) return commit()

  if (typeof document.startViewTransition !== 'function') {
    // Fallback: 400ms crossfade of colours, no reveal.
    root.classList.add('theme-fading')
    commit()
    window.setTimeout(() => root.classList.remove('theme-fading'), 450)
    return
  }

  const rect = origin?.getBoundingClientRect()
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 40
  const y = rect ? rect.top + rect.height / 2 : 32
  const radius = farthestCorner(x, y)
  const transition = document.startViewTransition(() => flushSync(commit))
  transition.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: REVEAL_MS, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
    .catch(() => undefined)
}

/** The one header theme control: the sun/moon toggle between light and dark. */
export function ThemeToggle() {
  const { mode } = useThemeLayers()
  const dark = mode === 'dark'

  return (
    <div className={styles.controls}>
      <button
        type="button"
        className={styles.mode}
        aria-pressed={dark}
        aria-label="Dark mode"
        data-mode-now={mode}
        onClick={(e) => {
          const target = e.currentTarget
          reveal(target, () => chooseMode(dark ? 'light' : 'dark'))
        }}
      >
        <svg className={`${styles.icon} ${styles.sun}`} viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <circle cx="12" cy="12" r="4.2" fill="currentColor" />
          <path
            d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
        <svg className={`${styles.icon} ${styles.moon}`} viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path
            d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a8.4 8.4 0 1 0 10.8 10.8Z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M17 3.5v3M15.5 5h3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )
}
