// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { bootThemeLayers } from '../../themes/layers'
import { LayoutEditor } from './LayoutEditor'
import { LayoutsPage } from './LayoutsPage'
import { json, problem, renderAdmin, route, stubFetch, type Call } from './testSupport'
import type { AdminLayout } from './types'

const layout = (over: Partial<AdminLayout>): AdminLayout => ({
  id: 'ken-burns',
  name: 'Ken Burns',
  builtIn: true,
  basedOn: null,
  definition: { layout: 'ken-burns', params: { autoplay: true, intervalMs: 7000, zoom: 1.15 } },
  usedBy: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...over,
})
const OURS = layout({ id: 'our-burns', name: 'Our burns', builtIn: false, basedOn: 'ken-burns', usedBy: ['our-firsts'] })

let calls: Call[]
const common = [
  route('GET', '/api/admin/media', () => json({ items: [], page: 0, size: 12, total: 0 })),
  route('GET', '/api/admin/themes', () => json([])),
]

function editor() {
  calls = stubFetch(...common, route('PUT', '/api/admin/layouts/our-burns', (c) => json({ ...OURS, ...(c.body as object) })))
  renderAdmin(<LayoutEditor layout={OURS} />)
}

const jsonBox = () => screen.getByLabelText('Definition') as HTMLTextAreaElement
const definition = () => JSON.parse(jsonBox().value) as { layout: string; mobileFallback?: string; params?: Record<string, unknown> }

beforeEach(() => {
  localStorage.clear()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  bootThemeLayers()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('LayoutEditor', () => {
  it("offers the layout's own typed params with their bounds", () => {
    editor()
    const zoom = screen.getByLabelText(/^zoom/) as HTMLInputElement
    expect([zoom.type, zoom.min, zoom.max, zoom.step]).toEqual(['range', '1', '1.5', '0.01'])
    expect(screen.getByLabelText('shadow').matches(':disabled')).toBe(true)
    expect(screen.getByLabelText('Set shadow')).toBeTruthy()
  })

  it('a form edit rewrites the JSON, and a valid JSON edit moves the form', () => {
    editor()
    fireEvent.change(screen.getByLabelText(/^zoom/), { target: { value: '1.3' } })
    expect(definition().params!.zoom).toBe(1.3)
    fireEvent.click(screen.getByLabelText('Set shadow'))
    fireEvent.change(screen.getByLabelText('shadow'), { target: { value: 'glow' } })
    expect(definition().params!.shadow).toBe('glow')
    fireEvent.change(screen.getByLabelText('Mobile fallback'), { target: { value: 'masonry' } })
    expect(definition().mobileFallback).toBe('masonry')

    fireEvent.change(jsonBox(), { target: { value: JSON.stringify({ layout: 'ken-burns', params: { zoom: 1.4 } }) } })
    expect((screen.getByLabelText(/^zoom/) as HTMLInputElement).value).toBe('1.4')
    expect((screen.getByLabelText('Set shadow') as HTMLInputElement).checked).toBe(false)
  })

  it("checks the JSON against the layout's own params schema, inline", () => {
    editor()
    fireEvent.change(jsonBox(), { target: { value: JSON.stringify({ layout: 'ken-burns', params: { zoom: 2 } }) } })
    const list = document.getElementById(jsonBox().getAttribute('aria-describedby')!.split(' ')[1]!)!
    expect(list.textContent).toContain('params.zoom')
    expect((screen.getByRole('button', { name: 'Save layout' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('a new layout drops a phone fallback that names it', () => {
    editor()
    fireEvent.change(screen.getByLabelText('Mobile fallback'), { target: { value: 'masonry' } })
    fireEvent.change(screen.getByLabelText('Layout'), { target: { value: 'masonry' } })
    expect(definition()).toEqual({ layout: 'masonry' })
    fireEvent.change(screen.getByLabelText('Mobile fallback'), { target: { value: 'timeline' } })
    fireEvent.change(screen.getByLabelText('Layout'), { target: { value: 'orbit' } })
    expect(definition()).toEqual({ layout: 'orbit', mobileFallback: 'timeline' })
  })

  it("lists the server's field errors on the definition", async () => {
    calls = stubFetch(
      ...common,
      route('PUT', '/api/admin/layouts/our-burns', () =>
        problem('validation-failed', 400, { detail: 'Validation failed', errors: [{ field: 'definition.params.zoom', message: 'must be at most 1.5' }] }),
      ),
    )
    renderAdmin(<LayoutEditor layout={OURS} />)
    fireEvent.click(screen.getByRole('button', { name: 'Save layout' }))
    expect(await screen.findByText('must be at most 1.5', { exact: false })).toBeTruthy()
    expect(screen.getByText('definition.params.zoom')).toBeTruthy()
  })

  it('saves the name and definition', async () => {
    editor()
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Slow burns' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save layout' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true))
    expect(calls.find((c) => c.method === 'PUT')!.body).toEqual({ name: 'Slow burns', definition: OURS.definition })
    expect(await screen.findByText('Layout saved.')).toBeTruthy()
  })
})

describe('LayoutsPage', () => {
  function page(...extra: Parameters<typeof stubFetch>) {
    calls = stubFetch(...extra, ...common, route('GET', '/api/admin/layouts', () => json([layout({}), OURS])))
    renderAdmin(
      <Routes>
        <Route path="/admin/layouts/*" element={<LayoutsPage />} />
      </Routes>,
      '/admin/layouts',
    )
  }
  const card = async (name: string) => (await screen.findByRole('heading', { name })).closest('li')!

  it('refuses to delete a layout in use, naming the chapter', async () => {
    page(route('DELETE', '/api/admin/layouts/our-burns', () => problem('scene-in-use', 409, { usedBy: ['our-firsts'] })))
    const ours = await card('Our burns')
    fireEvent.click(within(ours).getByRole('button', { name: 'Delete' }))
    fireEvent.click(within(ours).getByRole('button', { name: 'Yes, delete Our burns' }))
    expect((await within(ours).findByRole('alert')).textContent).toContain('still used by 1 chapter(s): our-firsts')
  })

  it('resets a copy to its built-in', async () => {
    page(route('POST', '/api/admin/layouts/our-burns/reset', () => json(OURS)))
    const ours = await card('Our burns')
    fireEvent.click(within(ours).getByRole('button', { name: 'Reset' }))
    fireEvent.click(within(ours).getByRole('button', { name: 'Yes, back to ken-burns' }))
    expect((await within(ours).findByRole('status')).textContent).toBe('Reset to ken-burns.')
  })

  it('duplicates a built-in', async () => {
    page(route('POST', '/api/admin/layouts/ken-burns/duplicate', () => json(layout({ id: 'ken-burns-copy', builtIn: false }), 201)))
    fireEvent.click(within(await card('Ken Burns')).getByRole('button', { name: 'Duplicate' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/api/admin/layouts/ken-burns/duplicate')).toBe(true))
  })
})
