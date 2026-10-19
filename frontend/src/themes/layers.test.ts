// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  bootThemeLayers,
  chooseMode,
  getThemeLayers,
  LEGACY_THEME_KEY,
  mapLegacyTheme,
  MIDNIGHT_KEY,
  MODE_KEY,
  setMidnight,
  watchSystemMode,
} from './layers'
import { MIDNIGHT_TOKENS, SITE_TOKENS } from './siteTokens'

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
  it('starts on the site theme in the OS mode with nothing stored; no palette attribute', () => {
    stubOs(true)
    bootThemeLayers()
    expect(root.dataset.mode).toBe('dark')
    expect(root.dataset.palette).toBeUndefined()
    expect(root.dataset.midnight).toBeUndefined()
    expect(root.style.getPropertyValue('--bg')).toBe(SITE_TOKENS.dark.tokens.bg)
    expect(root.style.colorScheme).toBe('dark')
    expect(meta()).toBe(SITE_TOKENS.dark.tokens.bg)
    expect(getThemeLayers()).toEqual({ mode: 'dark', modeChosen: false, midnight: false })
  })

  it('follows the OS live until the viewer picks a mode, then stays put', () => {
    bootThemeLayers()
    const stop = watchSystemMode()
    expect(root.dataset.mode).toBe('light')
    osTurns(true)
    expect(root.dataset.mode).toBe('dark')
    expect(root.style.getPropertyValue('--text')).toBe(SITE_TOKENS.dark.tokens.text)

    chooseMode('light')
    osTurns(true)
    expect(root.dataset.mode).toBe('light')
    stop()
    expect(osListener).toBeNull()
  })
})

describe('viewer choice', () => {
  it('persists the mode and survives a reload', () => {
    bootThemeLayers()
    chooseMode('dark')
    expect(localStorage.getItem(MODE_KEY)).toBe('dark')
    expect(root.style.getPropertyValue('--accent')).toBe(SITE_TOKENS.dark.tokens.accent)

    stubOs(false)
    bootThemeLayers() // reload
    expect(root.dataset.mode).toBe('dark')
  })

  it('keeps applying when storage is blocked', () => {
    bootThemeLayers()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    expect(() => chooseMode('dark')).not.toThrow()
    expect(root.dataset.mode).toBe('dark')
  })

  it('ignores junk stored values and any palette saved by the earlier palette picker', () => {
    localStorage.setItem(MODE_KEY, 'dim')
    localStorage.setItem('our-story-palette', 'love')
    localStorage.setItem('our-story-palette-default', 'rose')
    bootThemeLayers()
    expect(root.dataset.mode).toBe('light')
    expect(root.dataset.palette).toBeUndefined()
    expect(root.style.getPropertyValue('--accent')).toBe(SITE_TOKENS.light.tokens.accent)
  })
})

describe('legacy data-theme values', () => {
  it("ignores a legacy 'rose' (it was saved automatically): the OS mode applies", () => {
    expect(mapLegacyTheme('rose')).toEqual({})
    stubOs(true) // OS prefers dark
    localStorage.setItem(LEGACY_THEME_KEY, 'rose')
    bootThemeLayers()
    expect(root.dataset.mode).toBe('dark')
    expect(localStorage.getItem(LEGACY_THEME_KEY)).toBeNull()
    expect(localStorage.getItem(MODE_KEY)).toBeNull()
    expect(root.dataset.theme).toBeUndefined()
  })

  it("keeps a legacy 'cinema' as an explicit dark mode", () => {
    expect(mapLegacyTheme('cinema')).toEqual({ mode: 'dark' })
    stubOs(false) // the stored choice must beat a light OS
    localStorage.setItem(LEGACY_THEME_KEY, 'cinema')
    bootThemeLayers()
    expect(root.dataset.mode).toBe('dark')
    expect(localStorage.getItem(LEGACY_THEME_KEY)).toBeNull()
    expect(localStorage.getItem(MODE_KEY)).toBe('dark')
  })

  it('a newer explicit choice wins over the legacy key; junk maps to nothing', () => {
    localStorage.setItem(LEGACY_THEME_KEY, 'cinema')
    localStorage.setItem(MODE_KEY, 'light')
    bootThemeLayers()
    expect(root.dataset.mode).toBe('light')
    expect(mapLegacyTheme('neon')).toBeNull()
    expect(mapLegacyTheme(null)).toBeNull()
  })
})

describe('midnight', () => {
  it('overrides the site tokens in both modes behind data-midnight, and hands back the site theme', () => {
    bootThemeLayers()
    chooseMode('dark')
    setMidnight(true)
    expect(root.dataset.midnight).toBe('true')
    expect(localStorage.getItem(MIDNIGHT_KEY)).toBe('true')
    chooseMode('light')
    expect(root.style.getPropertyValue('--bg')).toBe(MIDNIGHT_TOKENS.light.tokens.bg)
    expect(root.style.colorScheme).toBe('dark')
    setMidnight(false)
    expect(root.dataset.midnight).toBeUndefined()
    expect(root.dataset.mode).toBe('light')
    expect(root.style.getPropertyValue('--bg')).toBe(SITE_TOKENS.light.tokens.bg)
  })
})
