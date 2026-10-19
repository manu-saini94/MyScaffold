// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { bootThemeLayers, chooseMode } from './layers'
import { SITE_TOKENS } from './siteTokens'
import { TOKEN_NAMES, WALLPAPER_TOKEN_NAMES } from './tokens'
import { ThemeScope } from './ThemeScope'

const { COSMOS_BG } = vi.hoisted(() => ({ COSMOS_BG: { light: '#e8ecff', dark: '#02030c' } as const }))

// Cosmos gets its own background AND tries to smuggle in text, accent and surface colours, as a careless Phase F
// edit (or a cast) could. The scope must apply the background and ignore the rest.
vi.mock('./registry', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./registry')>()
  const cosmos = actual.WORLD_THEMES.cosmos
  const smuggle = (mode: 'light' | 'dark') => ({
    tokens: { ...cosmos.wallpaper[mode].tokens, bg: COSMOS_BG[mode], text: '#ff0000', accent: '#00ff00', surface: '#0000ff' },
  })
  return {
    ...actual,
    WORLD_THEMES: { ...actual.WORLD_THEMES, cosmos: { ...cosmos, wallpaper: { light: smuggle('light'), dark: smuggle('dark') } } },
  }
})

const root = document.documentElement

beforeEach(() => {
  localStorage.clear()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  bootThemeLayers()
})

afterEach(cleanup)

function renderScope(mode?: 'light' | 'dark') {
  render(
    <>
      <p data-testid="outside">site</p>
      <ThemeScope worldTheme="cosmos" mode={mode}>
        <p data-testid="inside">world</p>
      </ThemeScope>
    </>,
  )
  return screen.getByTestId('inside').parentElement as HTMLElement
}

/** The custom properties set inline on `el`. */
const inlineProps = (el: HTMLElement) => Array.from(el.style).filter((p) => p.startsWith('--'))

describe('ThemeScope', () => {
  it('lays the world wallpaper on its subtree only; the site keeps its theme', () => {
    const scope = renderScope()
    expect(scope.dataset.worldTheme).toBe('cosmos')
    expect(scope.dataset.mode).toBe('light')
    expect(scope.style.display).toBe('contents')
    expect(scope.style.getPropertyValue('--bg')).toBe(COSMOS_BG.light)
    expect(scope.contains(screen.getByTestId('outside'))).toBe(false)
    expect(screen.getByTestId('outside').style.getPropertyValue('--bg')).toBe('')

    expect(root.style.getPropertyValue('--bg')).toBe(SITE_TOKENS.light.tokens.bg)
    expect(root.dataset.worldTheme).toBe('cosmos')
  })

  it('cannot change --text, accents or surfaces, even when the theme tries', () => {
    const scope = renderScope()
    expect(inlineProps(scope).sort()).toEqual(WALLPAPER_TOKEN_NAMES.map((n) => `--${n}`).sort())
    for (const name of TOKEN_NAMES.filter((n) => !(WALLPAPER_TOKEN_NAMES as readonly string[]).includes(n))) {
      expect(scope.style.getPropertyValue(`--${name}`), name).toBe('')
    }
    expect(scope.style.getPropertyValue('--font-display')).toBe('')
    expect(scope.style.colorScheme).toBe('')
    // what the subtree inherits for text is the site's
    expect(root.style.getPropertyValue('--text')).toBe(SITE_TOKENS.light.tokens.text)
    expect(root.style.getPropertyValue('--accent')).toBe(SITE_TOKENS.light.tokens.accent)
  })

  it('follows the site mode unless pinned', () => {
    const scope = renderScope()
    act(() => chooseMode('dark'))
    expect(scope.dataset.mode).toBe('dark')
    expect(scope.style.getPropertyValue('--bg')).toBe(COSMOS_BG.dark)
    expect(scope.style.getPropertyValue('--text')).toBe('')
    cleanup()

    const pinned = renderScope('light')
    expect(pinned.dataset.mode).toBe('light')
    expect(pinned.style.getPropertyValue('--bg')).toBe(COSMOS_BG.light)
  })

  it('removes <html data-world-theme> when the world closes', () => {
    renderScope()
    cleanup()
    expect(root.dataset.worldTheme).toBeUndefined()
  })
})
