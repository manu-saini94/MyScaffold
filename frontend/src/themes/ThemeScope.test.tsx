// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { bootThemeLayers, chooseMode, choosePalette } from './layers'
import { PALETTE_TOKENS } from './palettes'
import { WORLD_THEMES } from './registry'
import { ThemeScope } from './ThemeScope'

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
  choosePalette('rose') // site palette differs from the (royal-based) placeholder world tokens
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

describe('ThemeScope', () => {
  it('applies the world tokens to its subtree only; the site keeps its palette', () => {
    const scope = renderScope()
    expect(scope.dataset.worldTheme).toBe('cosmos')
    expect(scope.dataset.mode).toBe('light')
    expect(scope.style.display).toBe('contents')
    expect(scope.style.getPropertyValue('--bg')).toBe(WORLD_THEMES.cosmos.tokens.light.tokens.bg)
    expect(scope.contains(screen.getByTestId('outside'))).toBe(false)
    expect(screen.getByTestId('outside').style.getPropertyValue('--bg')).toBe('')

    expect(root.dataset.palette).toBe('rose')
    expect(root.style.getPropertyValue('--bg')).toBe(PALETTE_TOKENS.rose.light.tokens.bg)
    expect(root.dataset.worldTheme).toBe('cosmos')
  })

  it('follows the site mode unless pinned', () => {
    const scope = renderScope()
    act(() => chooseMode('dark'))
    expect(scope.dataset.mode).toBe('dark')
    expect(scope.style.getPropertyValue('--bg')).toBe(WORLD_THEMES.cosmos.tokens.dark.tokens.bg)
    cleanup()

    const pinned = renderScope('light')
    expect(pinned.dataset.mode).toBe('light')
    expect(pinned.style.getPropertyValue('--bg')).toBe(WORLD_THEMES.cosmos.tokens.light.tokens.bg)
  })

  it('removes <html data-world-theme> when the world closes', () => {
    renderScope()
    cleanup()
    expect(root.dataset.worldTheme).toBeUndefined()
  })
})
