import { applyTokens } from './applyTokens'
import { isMode, MIDNIGHT_THEME, SITE_THEME, type Mode, type SiteThemeEntry } from './registry'

/**
 * The site theme layers on <html>: data-mode (light | dark) and, while the Konami egg is on, data-midnight.
 * There is one site colour scheme; the mode follows the OS until the viewer presses the toggle.
 * A tiny external store, not a Redux slice: the pre-paint script, the Konami egg and the OS colour-scheme listener
 * all drive it outside React. React reads it through features/theme/useThemeLayers.
 * Storage keys must match public/assets/theme-init.v3.js. A palette saved by Phase B (our-story-palette) is ignored.
 */
export const MODE_KEY = 'our-story-mode'
export const MIDNIGHT_KEY = 'our-story-midnight'
/** Phase 0-8 single theme key ('rose' | 'cinema'); migrated on boot. */
export const LEGACY_THEME_KEY = 'our-story-theme'

export interface ThemeLayers {
  mode: Mode
  /** The viewer picked a mode; the OS setting no longer applies. */
  modeChosen: boolean
  /** Konami egg: shows the midnight tokens over the site theme. */
  midnight: boolean
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* private mode: the choice still applies for this session */
  }
}

/**
 * Old single-theme values. Phase 0-8 saved 'rose' automatically (it was the default), so it is NOT a choice: it maps
 * to nothing and the viewer gets the OS mode. 'cinema' could only come from pressing the toggle, so it keeps its
 * meaning as a mode (dark).
 */
export function mapLegacyTheme(value: string | null): { mode?: Mode } | null {
  if (value === 'rose') return {}
  if (value === 'cinema') return { mode: 'dark' }
  return null
}

export function systemMode(): Mode {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** Moves a legacy 'our-story-theme' choice to the mode key (a newer explicit choice wins) and drops the old key. */
export function migrateLegacyStorage(): void {
  const legacy = mapLegacyTheme(read(LEGACY_THEME_KEY))
  if (!legacy) return
  if (legacy.mode && !isMode(read(MODE_KEY))) write(MODE_KEY, legacy.mode)
  write(LEGACY_THEME_KEY, null)
}

export function readLayers(): ThemeLayers {
  const mode = read(MODE_KEY)
  return {
    mode: isMode(mode) ? mode : systemMode(),
    modeChosen: isMode(mode),
    midnight: read(MIDNIGHT_KEY) === 'true',
  }
}

/** The token source on screen: the site theme, or midnight while the egg is on. */
export function activeSiteTheme(layers: Pick<ThemeLayers, 'midnight'>): SiteThemeEntry {
  return layers.midnight ? MIDNIGHT_THEME : SITE_THEME
}

/** Writes the attributes, every token and the browser chrome colour for `layers`. */
export function applyLayers(layers: ThemeLayers, root: HTMLElement = document.documentElement): void {
  const entry = activeSiteTheme(layers)
  const set = entry.tokens[layers.mode]
  root.dataset.mode = layers.mode
  if (layers.midnight) root.dataset.midnight = 'true'
  else delete root.dataset.midnight
  applyTokens(root, set, entry.fonts)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', set.tokens.bg)
}

let state: ThemeLayers = { mode: 'light', modeChosen: false, midnight: false }
const listeners = new Set<() => void>()

function update(patch: Partial<ThemeLayers>): void {
  state = { ...state, ...patch }
  applyLayers(state)
  listeners.forEach((listener) => listener())
}

/** Reads storage (after migrating the legacy key) and applies the layers. Call once before the first render. */
export function bootThemeLayers(): void {
  migrateLegacyStorage()
  update(readLayers())
}

export function getThemeLayers(): ThemeLayers {
  return state
}

export function subscribeThemeLayers(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function chooseMode(mode: Mode): void {
  write(MODE_KEY, mode)
  update({ mode, modeChosen: true })
}

export function setMidnight(on: boolean): void {
  write(MIDNIGHT_KEY, on ? 'true' : null)
  update({ midnight: on })
}

/** Follows the OS colour scheme live while the viewer has not chosen a mode. Returns the unsubscribe. */
export function watchSystemMode(): () => void {
  if (typeof window.matchMedia !== 'function') return () => {}
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  const onChange = (e: MediaQueryListEvent) => {
    if (!state.modeChosen) update({ mode: e.matches ? 'dark' : 'light' })
  }
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
