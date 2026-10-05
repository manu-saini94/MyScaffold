import { applyTokens } from './applyTokens'
import { DEFAULT_PALETTE, isMode, isPaletteId, PALETTES, type Mode, type PaletteId, type SitePaletteId } from './registry'

/**
 * The site theme layers on <html>: data-palette (royal | love | rose | midnight) and data-mode (light | dark).
 * A tiny external store, not a Redux slice: the pre-paint script, the Konami egg and the OS colour-scheme listener
 * all drive it outside React. React reads it through features/theme/useThemeLayers.
 * Storage keys must match public/assets/theme-init.v2.js.
 */
export const PALETTE_KEY = 'our-story-palette'
export const MODE_KEY = 'our-story-mode'
/** The server's default palette, cached so the pre-paint script can show it before /api/experience answers. */
export const DEFAULT_PALETTE_KEY = 'our-story-palette-default'
export const MIDNIGHT_KEY = 'our-story-midnight'
/** Phase 0-8 single theme key ('rose' | 'cinema'); migrated on boot. */
export const LEGACY_THEME_KEY = 'our-story-theme'

export interface ThemeLayers {
  palette: PaletteId
  mode: Mode
  /** The viewer picked a palette; the server default no longer applies. */
  paletteChosen: boolean
  /** The viewer picked a mode; the OS setting no longer applies. */
  modeChosen: boolean
  /** Konami egg: shows the midnight palette over the chosen one. */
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
 * to nothing and the viewer gets the new default palette with the OS mode. 'cinema' could only come from pressing
 * the toggle, so it keeps its meaning as a mode (dark) while the palette follows the new default.
 */
export function mapLegacyTheme(value: string | null): { palette?: PaletteId; mode?: Mode } | null {
  if (value === 'rose') return {}
  if (value === 'cinema') return { mode: 'dark' }
  return null
}

export function systemMode(): Mode {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** Moves a legacy 'our-story-theme' choice to the new keys (a newer explicit choice wins) and drops the old key. */
export function migrateLegacyStorage(): void {
  const legacy = mapLegacyTheme(read(LEGACY_THEME_KEY))
  if (!legacy) return
  if (legacy.palette && !isPaletteId(read(PALETTE_KEY))) write(PALETTE_KEY, legacy.palette)
  if (legacy.mode && !isMode(read(MODE_KEY))) write(MODE_KEY, legacy.mode)
  write(LEGACY_THEME_KEY, null)
}

export function readLayers(): ThemeLayers {
  const palette = read(PALETTE_KEY)
  const mode = read(MODE_KEY)
  const serverDefault = read(DEFAULT_PALETTE_KEY)
  return {
    palette: isPaletteId(palette) ? palette : isPaletteId(serverDefault) ? serverDefault : DEFAULT_PALETTE,
    mode: isMode(mode) ? mode : systemMode(),
    paletteChosen: isPaletteId(palette),
    modeChosen: isMode(mode),
    midnight: read(MIDNIGHT_KEY) === 'true',
  }
}

export function effectivePalette(layers: Pick<ThemeLayers, 'palette' | 'midnight'>): SitePaletteId {
  return layers.midnight ? 'midnight' : layers.palette
}

/** Writes both attributes, every token and the browser chrome colour for `layers`. */
export function applyLayers(layers: ThemeLayers, root: HTMLElement = document.documentElement): void {
  const id = effectivePalette(layers)
  const entry = PALETTES[id]
  const set = entry.tokens[layers.mode]
  root.dataset.palette = id
  root.dataset.mode = layers.mode
  applyTokens(root, set, entry.fonts)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', set.tokens.bg)
}

let state: ThemeLayers = { palette: DEFAULT_PALETTE, mode: 'light', paletteChosen: false, modeChosen: false, midnight: false }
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

export function choosePalette(palette: PaletteId): void {
  write(PALETTE_KEY, palette)
  update({ palette, paletteChosen: true })
}

export function chooseMode(mode: Mode): void {
  write(MODE_KEY, mode)
  update({ mode, modeChosen: true })
}

/** The server default (experience.defaultPalette). Applies only while the viewer has not picked a palette. */
export function applyDefaultPalette(palette: PaletteId): void {
  write(DEFAULT_PALETTE_KEY, palette)
  if (!state.paletteChosen && state.palette !== palette) update({ palette })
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
