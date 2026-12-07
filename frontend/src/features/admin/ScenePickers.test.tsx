// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { TRANSITIONS } from '../worlds/transitions/registry'
import type { TransitionId } from '../worlds/transitions/types'
import { WorldEditor } from './WorldEditor'
import { json, renderAdmin, route, stubFetch, ULID_A, type Call } from './testSupport'
import type { AdminLayout, AdminTheme, AdminWorld } from './types'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const WORLD: AdminWorld = {
  id: ULID_A,
  slug: 'first-trip',
  title: 'First trip',
  subtitle: null,
  tagline: null,
  layout: 'POLAROID_TABLE',
  coverMediaId: null,
  themeAccent: null,
  sortOrder: 0,
  unlockAt: null,
  introText: null,
  outroText: null,
  musicUrl: null,
  published: true,
  momentCount: 0,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  themeId: null,
  layoutId: null,
  transitionIn: null,
  transitionMs: null,
  transitionEasing: null,
}

const look = { bg: '#fbf3ec', bgAlt: '#fbf3ec', surface: '#fffaf5', accent: '#b3122f', accent2: '#946a30', text: '#3b1f1f', glow: '#b3122f' }
const theme = (id: string, name: string, builtIn = true) =>
  ({ id, name, builtIn, basedOn: null, usedBy: [], definition: { palette: { light: look, dark: { ...look, bg: '#1f1213' } } } }) as unknown as AdminTheme
const layout = (id: string, name: string, kind: string) =>
  ({ id, name, builtIn: true, basedOn: null, usedBy: [], definition: { layout: kind } }) as unknown as AdminLayout

const THEMES = [theme('love-letter', 'Love Letter'), theme('aurora-night', 'Aurora Night'), theme('our-blue', 'Our blue', false)]
const LAYOUTS = [layout('film-strip', 'Film strip', 'film-strip'), layout('masonry', 'Masonry', 'masonry'), layout('orbit', 'Orbit', 'orbit'), { ...layout('our-orbit', 'Our orbit', 'orbit'), builtIn: false, basedOn: 'orbit' }]

function editor(world: AdminWorld = WORLD) {
  const calls = stubFetch(
    route('GET', '/api/admin/themes', () => json(THEMES)),
    route('GET', '/api/admin/layouts', () => json(LAYOUTS)),
    route('GET', `/api/admin/worlds/${ULID_A}/moments`, () => json([])),
    route('PUT', `/api/admin/worlds/${ULID_A}`, () => json(world)),
  )
  renderAdmin(<WorldEditor world={world} />)
  openTab('Look')
  return calls
}

const openTab = (name: string) => fireEvent.click(screen.getByRole('tab', { name: new RegExp(`^${name}`) }))

async function save(calls: Call[]) {
  fireEvent.click(screen.getByRole('button', { name: 'Save chapter' }))
  await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true))
  return calls.find((c) => c.method === 'PUT')!.body as Record<string, unknown>
}

describe('chapter look pickers', () => {
  it('lists the built-in and custom themes with a light and dark swatch, plus none', async () => {
    editor()
    const picker = within(screen.getByTestId('theme-picker'))
    expect(await picker.findByRole('radio', { name: /Love Letter/ })).toBeTruthy()
    expect(picker.getByRole('radio', { name: /Our blue \(custom\)/ })).toBeTruthy()
    expect((picker.getByRole('radio', { name: 'None (default look)' }) as HTMLInputElement).checked).toBe(true)
    const swatch = picker.getByRole('radio', { name: /Aurora Night/ }).parentElement!.querySelectorAll('[aria-hidden] > span')
    expect(swatch).toHaveLength(2)
  })

  it('saves the picked theme, scene layout and transition through the world update', async () => {
    const calls = editor()
    fireEvent.click(await screen.findByRole('radio', { name: /Love Letter/ }))
    fireEvent.click(await screen.findByRole('radio', { name: 'Film strip' }))
    fireEvent.change(screen.getByLabelText('Transition in'), { target: { value: 'portal' } })
    fireEvent.change(screen.getByLabelText('Duration (ms)'), { target: { value: '1500' } })
    fireEvent.change(screen.getByLabelText('Easing'), { target: { value: 'ease-out' } })
    expect(await save(calls)).toMatchObject({
      themeId: 'love-letter',
      layoutId: 'film-strip',
      layout: 'FILM_STRIP', // the legacy column follows a scene layout that has a legacy twin
      transitionIn: 'portal',
      transitionMs: 1500,
      transitionEasing: 'ease-out',
    })
  })

  it('offers all 16 transitions, every one pickable, with no "coming soon" left', async () => {
    const calls = editor()
    await screen.findByRole('radio', { name: /Love Letter/ })
    const select = screen.getByLabelText('Transition in') as HTMLSelectElement
    const options = [...select.options].filter((o) => o.value)
    expect(options.map((o) => o.value)).toEqual([
      'crossfade', 'color-morph', 'portal', 'typewriter', 'match-cut', 'letter-reveal', 'zoom-through', 'shutter',
      'liquid-wipe', 'bloom', 'film-burn', 'particle-dissolve', 'camera-parallax', 'svg-morph', 'page-turn',
      'magnetic-cursor',
    ])
    expect(options.filter((o) => o.disabled)).toEqual([])
    // each shows its label, not its id
    expect(options.map((o) => o.textContent)).toEqual(options.map((o) => TRANSITIONS[o.value as TransitionId].label))
    expect(options.find((o) => o.value === 'page-turn')!.textContent).toBe('Page turn')
    expect(options.find((o) => o.value === 'svg-morph')!.textContent).toBe('SVG morph')
    fireEvent.change(select, { target: { value: 'page-turn' } })
    expect(await save(calls)).toMatchObject({ transitionIn: 'page-turn' })
  })

  it('"none" sends an explicit null', async () => {
    const calls = editor({ ...WORLD, themeId: 'love-letter', layoutId: 'film-strip', layout: 'FILM_STRIP', transitionIn: 'portal' })
    fireEvent.click(await screen.findByRole('radio', { name: 'None (default look)' }))
    fireEvent.click(screen.getByRole('radio', { name: 'None (the layout above)' }))
    fireEvent.change(screen.getByLabelText('Transition in'), { target: { value: '' } })
    const body = await save(calls)
    expect(body).toHaveProperty('themeId', null)
    expect(body).toHaveProperty('layoutId', null)
    expect(body).toHaveProperty('transitionIn', null)
  })

  it('every layout can be picked: none is unavailable', async () => {
    const calls = editor()
    const orbit = (await screen.findByRole('radio', { name: 'Orbit' })) as HTMLInputElement
    expect(within(screen.getByTestId('layout-picker')).queryByText(/unavailable|coming soon/)).toBeNull()
    expect(screen.getAllByRole('radio', { hidden: true }).filter((r) => (r as HTMLInputElement).disabled)).toEqual([])
    fireEvent.click(orbit)
    expect(await save(calls)).toMatchObject({ layoutId: 'orbit', layout: 'POLAROID_TABLE' })
  })

  it('groups the layouts by kind, a custom one with the kind it copies, each with a one-line hint', async () => {
    editor()
    await screen.findByRole('radio', { name: 'Orbit' })
    const picker = within(screen.getByTestId('layout-picker'))
    const groups = picker.getAllByRole('group').filter((g) => g.tagName !== 'FIELDSET')
    expect(groups.map((g) => document.getElementById(g.getAttribute('aria-labelledby')!)!.textContent)).toEqual([
      'Grids & walls', 'Film & slideshow', 'Maps & orbits',
    ])
    const maps = picker.getByRole('group', { name: 'Maps & orbits' })
    expect(within(maps).getAllByRole('radio').map((r) => r.getAttribute('value'))).toEqual(['orbit', 'our-orbit'])
    expect(within(picker.getByRole('group', { name: 'Grids & walls' })).getByRole('radio', { name: 'Masonry' })).toBeTruthy()
    expect(within(picker.getByRole('group', { name: 'Film & slideshow' })).getByRole('radio', { name: 'Film strip' })).toBeTruthy()
    // groups with no layouts in the list are left out
    expect(picker.queryByRole('group', { name: 'Playful' })).toBeNull()
    // the hint describes the radio without renaming it; a custom layout says which kind it is
    const description = (name: string) =>
      document.getElementById(picker.getByRole('radio', { name }).getAttribute('aria-describedby')!)!.textContent
    expect(description('Orbit')).toMatch(/circling/)
    expect(description('Our orbit')).toMatch(/^Orbit: .*circling/)
  })

  it('a registered layout with no legacy twin can be picked and leaves the legacy column as it was', async () => {
    const calls = editor()
    const masonry = (await screen.findByRole('radio', { name: 'Masonry' })) as HTMLInputElement
    expect(masonry.disabled).toBe(false)
    fireEvent.click(masonry)
    expect(await save(calls)).toMatchObject({ layoutId: 'masonry', layout: 'POLAROID_TABLE' })
  })

  it('while a scene layout is set, it owns the legacy Layout field (the two cannot disagree)', async () => {
    editor({ ...WORLD, layoutId: 'film-strip', layout: 'FILM_STRIP' })
    const legacy = screen.getByLabelText('Layout') as HTMLSelectElement
    expect(legacy.disabled).toBe(true)
    expect(screen.getByText(/Set by the scene layout below/)).toBeTruthy()
  })

  it('with no scene layout the legacy field is free again, and saves without a layoutId', async () => {
    const calls = editor({ ...WORLD, layoutId: 'film-strip', layout: 'FILM_STRIP' })
    fireEvent.click(await screen.findByRole('radio', { name: 'None (the layout above)', hidden: true }))
    const legacy = screen.getByLabelText('Layout') as HTMLSelectElement
    expect(legacy.disabled).toBe(false)
    fireEvent.change(legacy, { target: { value: 'CONSTELLATION' } })
    expect(await save(calls)).toMatchObject({ layoutId: null, layout: 'CONSTELLATION' })
  })

  it('shows the server field errors under their pickers, wired with aria-describedby', async () => {
    stubFetch(
      route('GET', '/api/admin/themes', () => json(THEMES)),
      route('GET', '/api/admin/layouts', () => json(LAYOUTS)),
      route('GET', `/api/admin/worlds/${ULID_A}/moments`, () => json([])),
      route('PUT', `/api/admin/worlds/${ULID_A}`, () =>
        json(
          {
            type: 'urn:ourstory:problem:validation-failed',
            title: 'Bad',
            status: 400,
            errors: [
              { field: 'themeId', message: 'unknown theme' },
              { field: 'layoutId', message: 'unknown layout' },
              { field: 'transitionIn', message: 'unknown transition' },
              { field: 'transitionEasing', message: 'unknown easing' },
            ],
          },
          400,
        ),
      ),
    )
    renderAdmin(<WorldEditor world={WORLD} />)
    fireEvent.click(screen.getByRole('button', { name: 'Save chapter' }))
    for (const [message, group] of [['unknown theme', 'Chapter theme'], ['unknown layout', 'Chapter scene layout']] as const) {
      const note = await screen.findByText(message)
      const fieldset = screen.getByRole('group', { name: group, hidden: true })
      expect(fieldset.getAttribute('aria-describedby')).toBe(note.id)
    }
    expect(screen.getByLabelText('Transition in').getAttribute('aria-describedby')).toBe(screen.getByText('unknown transition').id)
    expect(screen.getByLabelText('Easing').getAttribute('aria-describedby')).toBe(screen.getByText('unknown easing').id)
  })

  it('checks the duration before saving', async () => {
    const calls = editor()
    await screen.findByRole('radio', { name: /Love Letter/ })
    fireEvent.change(screen.getByLabelText('Duration (ms)'), { target: { value: '20' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save chapter' }))
    expect(await screen.findByText(/Use whole milliseconds from 100 to 6000/)).toBeTruthy()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
  })
})

describe('chapter look thumbnails', () => {
  it('draws a different decorative thumbnail for each scene layout, without renaming its radio', async () => {
    editor()
    const drawing = async (name: string) => (await screen.findByRole('radio', { name })).parentElement!.querySelector('svg')!
    const film = await drawing('Film strip')
    expect(film.getAttribute('aria-hidden')).toBe('true')
    expect(film.innerHTML).not.toBe((await drawing('Masonry')).innerHTML)
  })
})
