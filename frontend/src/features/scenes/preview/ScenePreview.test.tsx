// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { bootThemeLayers, MODE_KEY } from '../../../themes/layers'
import { SITE_THEME } from '../../../themes/registry'
import { installFakeWaapi, type FakeWaapi } from '../../worlds/transitions/test-waapi'
import { sceneThemeSchema } from '../theme/schema'
import { ScenePreview } from './ScenePreview'

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const TWILIGHT = sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, 'twilight-blend.json'), 'utf8'))).definition

let waapi: FakeWaapi

beforeEach(() => {
  localStorage.clear()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  bootThemeLayers()
  waapi = installFakeWaapi('auto')
})

afterEach(() => {
  cleanup()
  waapi.restore()
})

const preview = () =>
  render(
    <ScenePreview
      label="Theme preview"
      scene={{ theme: TWILIGHT, layout: null, title: 'Our chapter' }}
      photos={[]}
      transition={{ transitionIn: 'crossfade', transitionMs: 300, transitionEasing: 'linear' }}
    />,
  )

const panes = () => [...document.querySelectorAll<HTMLElement>('[data-scene-layer]')]

describe('ScenePreview without a theme', () => {
  it("pins each pane to its own mode with the site's token set, whatever the site toggle says", () => {
    localStorage.setItem(MODE_KEY, 'dark')
    bootThemeLayers()
    expect(document.documentElement.dataset.mode).toBe('dark')
    render(<ScenePreview label="Layout preview" scene={{ theme: null, layout: null, title: 'Plain' }} photos={[]} />)
    const plain = [...document.querySelectorAll<HTMLElement>('[data-plain-mode]')]
    expect(plain.map((el) => el.dataset.plainMode)).toEqual(['light', 'dark'])
    expect(plain.map((el) => el.style.getPropertyValue('--bg'))).toEqual([SITE_THEME.tokens.light.tokens.bg, SITE_THEME.tokens.dark.tokens.bg])
    expect(plain[0]!.style.colorScheme).toBe('light')
  })
})

describe('ScenePreview', () => {
  it('shows the chapter in light and dark side by side, each in its own theme scope and mode', () => {
    preview()
    const region = screen.getByRole('region', { name: 'Theme preview' })
    expect(within(region).getAllByRole('heading', { level: 1, name: 'Our chapter' })).toHaveLength(2)
    const scopes = [...region.querySelectorAll<HTMLElement>('[data-theme-scope]')]
    expect(scopes.map((s) => s.style.getPropertyValue('--scene-bg'))).toEqual([TWILIGHT.palette.light.bg, TWILIGHT.palette.dark.bg])
    // two stages on one page: their heading ids never collide
    const ids = within(region).getAllByRole('heading', { level: 1 }).map((h) => h.id)
    expect(new Set(ids).size).toBe(2)
  })

  it('toggles to one mode', () => {
    preview()
    fireEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect(screen.getByRole('button', { name: 'Dark' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(document.querySelector<HTMLElement>('[data-theme-scope]')!.style.getPropertyValue('--scene-bg')).toBe(TWILIGHT.palette.dark.bg)
  })

  it('"Play transition" starts on the plain look and runs the entrance into the chapter', async () => {
    preview()
    fireEvent.click(screen.getByRole('button', { name: 'Light' }))
    const play = screen.getByRole('button', { name: 'Play transition' })
    play.focus()
    fireEvent.click(play)
    expect(screen.getByRole('heading', { level: 1, name: 'Before' })).toBeTruthy()
    await waitFor(() => expect(panes().map((p) => p.dataset.sceneLayer)).toEqual(['to']))
    expect(screen.getByRole('heading', { level: 1, name: 'Our chapter' })).toBeTruthy()
    // the crossfade ran on the chapter's own clock
    expect(waapi.animations.some((a) => a.options.duration === 300 && a.options.easing === 'linear')).toBe(true)
    // focus stays on the button that started it
    expect(document.activeElement).toBe(play)
  })
})
