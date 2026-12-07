// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { bootThemeLayers } from '../../themes/layers'
import { json, problem, renderAdmin, route, stubFetch } from '../admin/testSupport'
import { sceneThemeSchema } from '../scenes/theme/schema'
import { TRANSITIONS } from '../worlds/transitions/registry'
import type { TransitionId } from '../worlds/transitions/types'
import PlaygroundRoute from './PlaygroundRoute'

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const theme = (id: string) => {
  const t = sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, `${id}.json`), 'utf8')))
  return { ...t, builtIn: true, basedOn: null, usedBy: [] }
}
const ME = { email: 'you@example.com', name: 'Admin', admin: true, pickerConnected: false }

beforeEach(() => {
  localStorage.clear()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  bootThemeLayers()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('/playground', () => {
  it.each([
    ['anonymous', 401],
    ['a viewer', 403],
  ])('%s gets the admin sign-in and no playground data is asked for', async (_who, status) => {
    const calls = stubFetch(route('GET', '/api/admin/me', () => problem('nope', status)))
    renderAdmin(<PlaygroundRoute />, '/playground')
    const signIn = await screen.findByRole('link', { name: 'Sign in with Google' })
    expect(signIn.getAttribute('href')).toBe('/oauth2/authorization/google?from=playground')
    expect(screen.queryByRole('button', { name: 'Play transition' })).toBeNull()
    expect(calls.map((c) => c.path)).toEqual(['/api/admin/me'])
  })

  it('the admin runs any transition between any two theme and layout pairs', async () => {
    const calls = stubFetch(
      route('GET', '/api/admin/me', () => json(ME)),
      route('GET', '/api/admin/themes', () => json([theme('twilight-blend'), theme('aurora-night')])),
      route('GET', '/api/admin/layouts', () => json([{ id: 'masonry', name: 'Masonry', builtIn: true, basedOn: null, usedBy: [], definition: { layout: 'masonry' } }])),
      route('GET', '/api/admin/media', () => json({ items: [], page: 0, size: 12, total: 0 })),
    )
    renderAdmin(<PlaygroundRoute />, '/playground')
    const from = await screen.findByRole('group', { name: 'From' })
    const to = screen.getByRole('group', { name: 'To' })
    fireEvent.change(within(from).getByLabelText('Theme'), { target: { value: 'twilight-blend' } })
    fireEvent.change(within(to).getByLabelText('Theme'), { target: { value: 'aurora-night' } })
    fireEvent.change(within(to).getByLabelText('Layout'), { target: { value: 'masonry' } })
    const transition = screen.getByLabelText('Transition') as HTMLSelectElement
    // every one of the 16 can be played, the lazy five included
    expect([...transition.options].filter((o) => o.value && !o.disabled)).toHaveLength(16)
    expect(transition.textContent).not.toMatch(/coming soon/)
    // each shows its label, not its id
    const picked = [...transition.options].filter((o) => o.value)
    expect(picked.map((o) => o.textContent)).toEqual(picked.map((o) => TRANSITIONS[o.value as TransitionId].label))
    expect(picked.find((o) => o.value === 'magnetic-cursor')!.textContent).toBe('Magnetic cursor')
    fireEvent.change(transition, { target: { value: 'page-turn' } })
    const region = screen.getByRole('region', { name: 'Playground preview' })
    const scopes = [...region.querySelectorAll<HTMLElement>('[data-theme-scope]')]
    expect(scopes.map((s) => s.style.getPropertyValue('--scene-bg'))).toContain(theme('aurora-night').definition.palette.light.bg)
    expect(within(region).getByRole('button', { name: 'Play transition' })).toBeTruthy()
    expect(calls.some((c) => c.path === '/api/admin/themes')).toBe(true)
  })

  it('each side can wear a live wallpaper, with or without a theme, and the preview draws it', async () => {
    stubFetch(
      route('GET', '/api/admin/me', () => json(ME)),
      route('GET', '/api/admin/themes', () => json([theme('aurora-night')])),
      route('GET', '/api/admin/layouts', () => json([])),
      route('GET', '/api/admin/media', () => json({ items: [], page: 0, size: 12, total: 0 })),
    )
    renderAdmin(<PlaygroundRoute />, '/playground')
    const to = await screen.findByRole('group', { name: 'To' })
    const wallpaper = within(to).getByLabelText('Wallpaper') as HTMLSelectElement
    expect([...wallpaper.options].filter((o) => o.value)).toHaveLength(15)
    expect([...wallpaper.options].find((o) => o.value === 'lotus-pond')!.textContent).toBe('Lotus pond')
    fireEvent.change(wallpaper, { target: { value: 'lotus-pond' } })
    const region = screen.getByRole('region', { name: 'Playground preview' })
    const drawn = () => [...region.querySelectorAll<HTMLElement>('[data-part="wallpaper"]')].map((w) => w.dataset.wallpaper)
    expect(drawn()).toContain('lotus-pond')
    fireEvent.change(within(to).getByLabelText('Theme'), { target: { value: 'aurora-night' } })
    expect(drawn()).toContain('lotus-pond')
    expect(region.querySelector('[data-theme-scope] [data-part="wallpaper"]')).not.toBeNull()
  })
})
