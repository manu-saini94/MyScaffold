import { useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { useThemeLayers } from '../../features/theme/useThemeLayers'
import { prefersReducedMotion } from '../../hooks/useReducedMotion'
import { chooseMode, choosePalette } from '../../themes/layers'
import { PALETTES, SELECTABLE_PALETTES, type PaletteId } from '../../themes/registry'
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

/** Header theme controls: the palette picker (a radiogroup) and the light/dark mode toggle. */
export function ThemeToggle() {
  const { palette, mode } = useThemeLayers()
  const radios = useRef<Partial<Record<PaletteId, HTMLButtonElement | null>>>({})
  const dark = mode === 'dark'

  const pick = (id: PaletteId) => {
    if (id !== palette) reveal(radios.current[id] ?? null, () => choosePalette(id))
  }

  // Roving focus: arrows move the selection, like native radio buttons.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const i = SELECTABLE_PALETTES.indexOf(palette)
    const next = SELECTABLE_PALETTES[(i + step + SELECTABLE_PALETTES.length) % SELECTABLE_PALETTES.length]!
    radios.current[next]?.focus()
    pick(next)
  }

  return (
    <div className={styles.controls}>
      <div role="radiogroup" aria-label="Colour palette" className={styles.palettes} onKeyDown={onKeyDown}>
        {SELECTABLE_PALETTES.map((id) => {
          const t = PALETTES[id].tokens[mode].tokens
          const swatch = { '--sw-bg': t.bg, '--sw-a': t.accent, '--sw-b': t['accent-2'] } as CSSProperties
          return (
            <button
              key={id}
              ref={(el) => {
                radios.current[id] = el
              }}
              type="button"
              role="radio"
              aria-checked={id === palette}
              aria-label={PALETTES[id].label}
              tabIndex={id === palette ? 0 : -1}
              className={styles.swatch}
              style={swatch}
              onClick={() => pick(id)}
            />
          )
        })}
      </div>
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
