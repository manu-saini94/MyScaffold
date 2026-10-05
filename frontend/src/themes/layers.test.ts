// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyDefaultPalette,
  bootThemeLayers,
  chooseMode,
  choosePalette,
  DEFAULT_PALETTE_KEY,
  getThemeLayers,
  LEGACY_THEME_KEY,
  mapLegacyTheme,
  MIDNIGHT_KEY,
  MODE_KEY,
  PALETTE_KEY,
  setMidnight,
  watchSystemMode,
} from './layers'
import { PALETTE_TOKENS } from './palettes'

const root = document.documentElement
const meta = () => document.head.querySelector('meta[name="theme-color"]')!.getAttribute('content')
let osListener: ((e: MediaQueryListEvent) => void) | null = null

/** Stubs prefers-color-scheme and captures the change listener so a test can flip the OS setting. */
function stubOs(dark: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: dark && query.includes('dark'),
    media: query,
    addEventListener: (_: string, l: (e: MediaQueryListEvent) => void) => {
      osListener = l
    },
    removeEventListener: () => {
      osListener = null
    },
  }))
}

const osTurns = (dark: boolean) => osListener?.({ matches: dark } as MediaQueryListEvent)

beforeEach(() => {
  localStorage.clear()
  document.head.innerHTML = '<meta name="theme-color" content="#ffffff">'
  osListener = null
  stubOs(false)
})

afterEach(() => vi.restoreAllMocks())

describe('defaults', () => {
  it('starts on royal in the OS mode with nothing stored', () => {
    stubOs(true)
    bootThemeLayers()
    expect(root.dataset.palette).toBe('royal')
    expect(root.dataset.mode).toBe('dark')
    expect(root.style.getPropertyValue('--bg')).toBe(PALETTE_TOKENS.royal.dark.tokens.bg)
    expect(root.style.colorScheme).toBe('dark')
    expect(meta()).toBe(PALETTE_TOKENS.royal.dark.tokens.bg)
    expect(getThemeLayers()).toMatchObject({ paletteChosen: false, modeChosen: false, midnight: false })
  })

  it('follows the OS live until the viewer picks a mode, then stays put', () => {
    bootThemeLayers()
    const stop = watchSystemMode()
    expect(root.dataset.mode).toBe('light')
    osTurns(true)
    expect(root.dataset.mode).toBe('dark')
    expect(root.style.getPropertyValue('--text')).toBe(PALETTE_TOKENS.royal.dark.tokens.text)

    chooseMode('light')
    osTurns(true)
    expect(root.dataset.mode).toBe('light')
    stop()
    expect(osListener).toBeNull()
  })
})

describe('viewer choices', () => {
  it('persist and survive a reload', () => {
    bootThemeLayers()
    choosePalette('love')
    chooseMode('dark')
    expect(localStorage.getItem(PALETTE_KEY)).toBe('love')
    expect(localStorage.getItem(MODE_KEY)).toBe('dark')
    expect(root.style.getPropertyValue('--accent')).toBe(PALETTE_TOKENS.love.dark.tokens.accent)

    stubOs(false)
    bootThemeLayers() // reload
    expect(root.dataset.palette).toBe('love')
    expect(root.dataset.mode).toBe('dark')
  })

  it('keeps applying when storage is blocked', () => {
    bootThemeLayers()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    expect(() => choosePalette('rose')).not.toThrow()
    expect(root.dataset.palette).toBe('rose')
  })

  it('ignores junk stored values', () => {
    localStorage.setItem(PALETTE_KEY, 'neon')
    localStorage.setItem(MODE_KEY, 'dim')
    bootThemeLayers()
    expect(root.dataset.palette).toBe('royal')
    expect(root.dataset.mode).toBe('light')
  })
})

describe('server default palette', () => {
  it('applies only while the viewer has not chosen, and is cached for the pre-paint script', () => {
    bootThemeLayers()
    applyDefaultPalette('love')
    expect(root.dataset.palette).toBe('love')
    expect(localStorage.getItem(DEFAULT_PALETTE_KEY)).toBe('love')
    expect(localStorage.getItem(PALETTE_KEY)).toBeNull() // not a choice

    bootThemeLayers() // reload: the cached default paints first
    expect(root.dataset.palette).toBe('love')

    choosePalette('rose')
    applyDefaultPalette('royal')
    expect(root.dataset.palette).toBe('rose')
  })
})

describe('legacy data-theme values', () => {
  it("ignores a legacy 'rose' (it was saved automatically): new default palette and the OS mode", () => {
    expect(mapLegacyTheme('rose')).toEqual({})
    stubOs(true) // OS prefers dark
    localStorage.setItem(LEGACY_THEME_KEY, 'rose')
    bootThemeLayers()
    expect(root.dataset.palette).toBe('royal')
    expect(root.dataset.mode).toBe('dark')
    expect(localStorage.getItem(LEGACY_THEME_KEY)).toBeNull()
    expect(localStorage.getItem(PALETTE_KEY)).toBeNull()
    expect(localStorage.getItem(MODE_KEY)).toBeNull()
    expect(root.dataset.theme).toBeUndefined()
  })

  it("keeps a legacy 'cinema' as an explicit dark mode on the new default palette", () => {
    expect(mapLegacyTheme('cinema')).toEqual({ mode: 'dark' })
    stubOs(false) // the stored choice must beat a light OS
    localStorage.setItem(LEGACY_THEME_KEY, 'cinema')
    bootThemeLayers()
    expect(root.dataset.palette).toBe('royal')
    expect(root.dataset.mode).toBe('dark')
    expect(localStorage.getItem(LEGACY_THEME_KEY)).toBeNull()
    expect(localStorage.getItem(PALETTE_KEY)).toBeNull()
    expect(localStorage.getItem(MODE_KEY)).toBe('dark')
  })

  it('a newer explicit choice wins over the legacy key; junk maps to nothing', () => {
    localStorage.setItem(LEGACY_THEME_KEY, 'cinema')
    localStorage.setItem(PALETTE_KEY, 'love')
    bootThemeLayers()
    expect(root.dataset.palette).toBe('love')
    expect(root.dataset.mode).toBe('dark')
    expect(mapLegacyTheme('neon')).toBeNull()
    expect(mapLegacyTheme(null)).toBeNull()
  })
})

describe('midnight', () => {
  it('overrides the palette in both modes and hands back the chosen palette', () => {
    bootThemeLayers()
    choosePalette('love')
    setMidnight(true)
    expect(root.dataset.palette).toBe('midnight')
    expect(localStorage.getItem(MIDNIGHT_KEY)).toBe('true')
    chooseMode('light')
    expect(root.style.getPropertyValue('--bg')).toBe(PALETTE_TOKENS.midnight.light.tokens.bg)
    setMidnight(false)
    expect(root.dataset.palette).toBe('love')
    expect(root.dataset.midnight).toBeUndefined()
  })
})
