// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { bootThemeLayers } from '../../themes/layers'
import { sceneThemeSchema } from '../scenes/theme/schema'
import { ThemesPage } from './ThemesPage'
import { json, noContent, problem, renderAdmin, route, stubFetch } from './testSupport'
import type { AdminTheme } from './types'

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const definition = (id: string) => sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, `${id}.json`), 'utf8'))).definition

const scene = (over: Partial<AdminTheme>): AdminTheme => ({
  id: 'twilight-blend',
  name: 'Twilight Blend',
  builtIn: true,
  basedOn: null,
  definition: definition('twilight-blend'),
  usedBy: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  contrastWarnings: [],
  ...over,
})

const BUILT_IN = scene({})
const OURS = scene({ id: 'our-twilight', name: 'Our twilight', builtIn: false, basedOn: 'twilight-blend', usedBy: ['where-it-all-began'] })
const EMPTY_LIBRARY = { items: [], page: 0, size: 12, total: 0 }

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

function page(...extra: Parameters<typeof stubFetch>) {
  const calls = stubFetch(
    ...extra,
    route('GET', '/api/admin/themes', () => json([BUILT_IN, OURS])),
    route('GET', '/api/admin/media', () => json(EMPTY_LIBRARY)),
  )
  renderAdmin(
    <>
      <Routes>
        <Route path="/admin/themes/*" element={<ThemesPage />} />
      </Routes>
      <Where />
    </>,
    '/admin/themes',
  )
  return calls
}

const card = async (name: string) => (await screen.findByRole('heading', { name })).closest('li')!

beforeEach(() => {
  localStorage.clear()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  bootThemeLayers()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('ThemesPage', () => {
  it('lists every theme as a card with a light and a dark live miniature', async () => {
    page()
    const builtIn = await card('Twilight Blend')
    expect(within(builtIn).getByText('Built-in')).toBeTruthy()
    const scopes = builtIn.querySelectorAll<HTMLElement>('[data-theme-scope]')
    expect([...scopes].map((s) => s.style.getPropertyValue('--scene-bg'))).toEqual(['#eef0f8', '#121834'])
    // a built-in is read-only: duplicate it, never edit or delete it
    expect(within(builtIn).queryByRole('link', { name: 'Edit' })).toBeNull()
    expect(within(builtIn).queryByRole('button', { name: 'Delete' })).toBeNull()
    const ours = await card('Our twilight')
    expect(within(ours).getByText('Used by 1')).toBeTruthy()
    expect(within(ours).getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe('/admin/themes/our-twilight')
  })

  it('Duplicate makes a custom copy and opens it in the editor', async () => {
    const copy = scene({ id: 'twilight-blend-copy', name: 'Twilight Blend (copy)', builtIn: false, basedOn: 'twilight-blend' })
    const calls = page(route('POST', '/api/admin/themes/twilight-blend/duplicate', () => json(copy, 201)))
    fireEvent.click(within(await card('Twilight Blend')).getByRole('button', { name: 'Duplicate' }))
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/admin/themes/twilight-blend-copy'))
    expect(calls.find((c) => c.method === 'POST')!.headers.get('X-XSRF-TOKEN')).toBe('test-token')
  })

  it('Delete asks first, and a theme still in use is refused with the chapters named', async () => {
    const calls = page(
      route('DELETE', '/api/admin/themes/our-twilight', () =>
        problem('scene-in-use', 409, { detail: 'This theme is used by 1 chapter(s).', usedBy: ['where-it-all-began'] }),
      ),
    )
    const ours = await card('Our twilight')
    fireEvent.click(within(ours).getByRole('button', { name: 'Delete' }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    const confirm = within(ours).getByRole('button', { name: 'Yes, delete Our twilight' })
    expect(document.activeElement).toBe(confirm)
    fireEvent.click(confirm)
    const alert = await within(ours).findByRole('alert')
    expect(alert.textContent).toContain('still used by 1 chapter(s): where-it-all-began')
    expect(alert.textContent).toContain('Pick another theme')
  })

  it('Delete of a theme no chapter uses removes it', async () => {
    const calls = page(route('DELETE', '/api/admin/themes/our-twilight', () => noContent()))
    const ours = await card('Our twilight')
    fireEvent.click(within(ours).getByRole('button', { name: 'Delete' }))
    fireEvent.click(within(ours).getByRole('button', { name: 'Yes, delete Our twilight' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/api/admin/themes/our-twilight')).toBe(true))
    // the list is asked again (the cache tag was dropped)
    await waitFor(() => expect(calls.filter((c) => c.method === 'GET' && c.path === '/api/admin/themes')).toHaveLength(2))
  })

  it('Reset puts a copy back to its built-in, after asking', async () => {
    const calls = page(route('POST', '/api/admin/themes/our-twilight/reset', () => json(OURS)))
    const ours = await card('Our twilight')
    fireEvent.click(within(ours).getByRole('button', { name: 'Reset' }))
    fireEvent.click(within(ours).getByRole('button', { name: 'Yes, back to twilight-blend' }))
    expect(await within(ours).findByRole('status')).toBeTruthy()
    expect(within(ours).getByRole('status').textContent).toBe('Reset to twilight-blend.')
    expect(calls.some((c) => c.method === 'POST' && c.path === '/api/admin/themes/our-twilight/reset')).toBe(true)
  })
})
