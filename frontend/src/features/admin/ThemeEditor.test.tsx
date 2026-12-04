// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { bootThemeLayers } from '../../themes/layers'
import { BUNDLED_SONGS } from '../../services/music'
import { sceneThemeSchema, type ThemeDefinition } from '../scenes/theme/schema'
import { TRANSITIONS } from '../worlds/transitions/registry'
import type { TransitionId } from '../worlds/transitions/types'
import { ThemeEditor } from './ThemeEditor'
import { json, problem, renderAdmin, route, stubFetch, type Call } from './testSupport'
import type { AdminTheme } from './types'

// fixed songs: these tests must not depend on which files are in frontend/mp3
vi.mock('virtual:bundled-songs', () => ({
  default: [
    { path: '/assets/music/first-song.mp3', label: 'First song' },
    { path: '/assets/music/second-song.mp3', label: 'Second song' },
  ],
}))

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const load = (id: string) => sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, `${id}.json`), 'utf8'))).definition
const TWILIGHT = load('twilight-blend')
/** The one built-in the engine leaves exactly as it is (contrast-parity.json): nothing to warn about. */
const VINTAGE = { ...OURS_BASE(), definition: load('vintage-film') }
function OURS_BASE(): AdminTheme {
  return {
    id: 'our-twilight', name: 'Our twilight', builtIn: false, basedOn: 'twilight-blend', definition: load('twilight-blend'), usedBy: [],
    createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', contrastWarnings: [],
  }
}

const OURS: AdminTheme = {
  id: 'our-twilight',
  name: 'Our twilight',
  builtIn: false,
  basedOn: 'twilight-blend',
  definition: TWILIGHT,
  usedBy: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  contrastWarnings: [],
}

let calls: Call[]

function editor(theme: AdminTheme = OURS, put: (c: Call) => Response = (c) => json({ ...theme, ...(c.body as object), contrastWarnings: [] })) {
  calls = stubFetch(
    route('GET', '/api/admin/media', () => json({ items: [], page: 0, size: 12, total: 0 })),
    route('PUT', `/api/admin/themes/${theme.id}`, put),
  )
  renderAdmin(<ThemeEditor theme={theme} />)
}

const jsonBox = () => screen.getByLabelText('Definition') as HTMLTextAreaElement
const typeJson = (value: unknown) => fireEvent.change(jsonBox(), { target: { value: typeof value === 'string' ? value : JSON.stringify(value) } })
const withLight = (patch: Partial<ThemeDefinition['palette']['light']>): ThemeDefinition => ({
  ...TWILIGHT,
  palette: { ...TWILIGHT.palette, light: { ...TWILIGHT.palette.light, ...patch } },
})

beforeEach(() => {
  localStorage.clear()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  bootThemeLayers()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('ThemeEditor: form and JSON stay in sync', () => {
  it('a colour picked in the form appears in the JSON', () => {
    editor()
    fireEvent.input(screen.getByLabelText('Light accent'), { target: { value: '#123456' } })
    expect(JSON.parse(jsonBox().value).palette.light.accent).toBe('#123456')
  })

  it('the "Live wallpaper" background picks one wallpaper per mode, and its wash enters the contrast check', () => {
    editor()
    fireEvent.change(screen.getByLabelText('Background type'), { target: { value: 'live' } })
    let bg = JSON.parse(jsonBox().value).background
    expect(bg.type).toBe('live')
    expect(bg.value).toEqual({ light: 'rose-garden', dark: 'jasmine-night' })
    expect(bg.animateGradient).toBeUndefined()
    const dark = screen.getByRole('group', { name: 'Dark wallpaper' })
    fireEvent.click(within(dark).getByRole('radio', { name: 'Lantern festival' }))
    bg = JSON.parse(jsonBox().value).background
    expect(bg.value).toEqual({ light: 'rose-garden', dark: 'lantern-festival' })
    expect(within(screen.getByRole('group', { name: 'Light wallpaper' })).getAllByRole('radio')).toHaveLength(15)
    expect(screen.getAllByText('wallpaper 1').length).toBeGreaterThan(0)
  })

  it('a valid JSON edit moves the form', () => {
    editor()
    typeJson(withLight({ text: '#00ff00' }))
    expect((screen.getByLabelText('Light text') as HTMLInputElement).value).toBe('#00ff00')
    fireEvent.change(screen.getByLabelText('Ambient layer'), { target: { value: 'snow' } })
    expect(JSON.parse(jsonBox().value).ambient.layer).toBe('snow')
    expect(JSON.parse(jsonBox().value).palette.light.text).toBe('#00ff00')
  })

  it('an invalid JSON edit lists the zod errors under the box, tied to it, and holds the form and Save', () => {
    editor()
    typeJson(withLight({ accent: 'red' }))
    const box = jsonBox()
    expect(box.getAttribute('aria-invalid')).toBe('true')
    const listId = box.getAttribute('aria-describedby')!.split(' ')[1]!
    const list = document.getElementById(listId)!
    expect(list.textContent).toContain('palette.light.accent')
    expect(list.textContent).toContain('must be a hex colour')
    expect((screen.getByLabelText('Light text') as HTMLInputElement).closest('fieldset')!.disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Save theme' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('a schema error from the form shows next to its field, tied by aria-describedby', () => {
    editor()
    fireEvent.change(screen.getByLabelText('Default transition length (ms)'), { target: { value: '50' } })
    const input = screen.getByLabelText('Default transition length (ms)')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(input.getAttribute('aria-describedby')!)!.textContent).toMatch(/>=100/)
  })
})

describe('ThemeEditor: default transition', () => {
  it('offers all 16 transitions, none disabled or marked coming soon', () => {
    editor()
    const select = screen.getByLabelText('Default transition') as HTMLSelectElement
    const options = [...select.options]
    expect(options).toHaveLength(16)
    expect(options.filter((o) => o.disabled)).toEqual([])
    expect(options.map((o) => o.textContent)).toEqual(options.map((o) => TRANSITIONS[o.value as TransitionId].label))
    expect(options.find((o) => o.value === 'particle-dissolve')!.textContent).toBe('Particle dissolve')
  })
})

describe('ThemeEditor: contrast check and saving', () => {
  it('shows the contrast report for both modes, and marks colours the engine adjusts', () => {
    editor({ ...OURS, definition: withLight({ text: '#bbbbbb' }) })
    const panel = screen.getByRole('region', { name: 'Contrast check' })
    expect(within(panel).getAllByRole('table')).toHaveLength(2)
    expect(within(panel).getAllByText('Replaced #bbbbbb').length).toBeGreaterThan(0)
  })

  it("recomputes the contrast report once an uploaded video's tones arrive", async () => {
    const id = '01JD3X5W8E2R7T9Y4V6H0Q1P4A'
    const night = withLight({ bg: '#000000', bgAlt: '#000000', surface: '#000000', text: '#bbbbbb' })
    const definition: ThemeDefinition = { ...night, background: { type: 'live', value: { light: `video:${id}`, dark: 'jasmine-night' } } }
    calls = stubFetch(
      route('GET', '/api/admin/media', () => json({ items: [], page: 0, size: 12, total: 0 })),
      route('GET', '/api/admin/videos', () =>
        json([{ id, name: 'White sea', width: 64, height: 64, durationMs: 2000, hasAudio: false, sizeBytes: 10, ready: true,
          tones: ['#ffffff', '#ffffff', '#ffffff'], createdAt: '2026-01-01T00:00:00Z', usedBy: { themes: [], chapters: [] } }]),
      ),
    )
    renderAdmin(<ThemeEditor theme={{ ...OURS, definition }} />)
    const panel = screen.getByRole('region', { name: 'Contrast check' })
    // grey on black reads until the white video is counted through the veil
    await waitFor(() => expect(within(panel).getAllByText('Replaced #bbbbbb').length).toBeGreaterThan(0))
  })

  it('warns before saving a palette the engine has to adjust, then saves on "Save anyway"', async () => {
    editor({ ...OURS, definition: withLight({ text: '#bbbbbb' }) })
    fireEvent.click(screen.getByRole('button', { name: 'Save theme' }))
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
    const warning = screen.getByRole('alertdialog', { name: 'Adjusted colours' })
    expect(warning.textContent).toContain('Light text: #bbbbbb is replaced')
    // focus lands on the dialog's heading, not on the button that would save: a stray Enter must not commit
    expect(document.activeElement).toBe(within(warning).getByRole('heading', { name: 'Adjusted colours' }))
    const anyway = within(warning).getByRole('button', { name: 'Save anyway' })
    fireEvent.click(anyway)
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true))
    const body = calls.find((c) => c.method === 'PUT')!.body as { name: string; definition: ThemeDefinition }
    expect(body.definition.palette.light.text).toBe('#bbbbbb')
    expect(await screen.findByText('Theme saved.')).toBeTruthy()
  })

  it('the warning closes when the palette turns unreadable, and nothing is saved', () => {
    editor({ ...OURS, definition: withLight({ text: '#bbbbbb' }) })
    fireEvent.click(screen.getByRole('button', { name: 'Save theme' }))
    expect(screen.getByRole('alertdialog', { name: 'Adjusted colours' })).toBeTruthy()
    typeJson({ ...TWILIGHT, palette: { ...TWILIGHT.palette, dark: { ...TWILIGHT.palette.dark, bg: '#808080', bgAlt: '#808080', surface: '#000000' } } })
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
  })

  it('the live regions are in the page before they speak', () => {
    editor()
    const box = jsonBox()
    expect(document.querySelector('[aria-live="polite"][data-json-issues]')).not.toBeNull()
    expect(box.getAttribute('aria-describedby')!.split(' ')).toHaveLength(1)
    expect(screen.getByTestId('theme-save-status').getAttribute('role')).toBe('status')
  })

  it('a palette that reads saves at once', async () => {
    editor(VINTAGE)
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Evening' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save theme' }))
    await waitFor(() => expect((calls.find((c) => c.method === 'PUT')?.body as { name: string })?.name).toBe('Evening'))
  })

  it('an unreadable palette cannot be saved, and says why', () => {
    editor()
    typeJson({ ...TWILIGHT, palette: { ...TWILIGHT.palette, dark: { ...TWILIGHT.palette.dark, bg: '#ffffff', surface: '#000000' } } })
    expect(screen.getAllByRole('alert').some((a) => a.textContent!.includes('No text colour reads on every background in dark mode'))).toBe(true)
    expect((screen.getByRole('button', { name: 'Save theme' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it("shows the server's refusal", async () => {
    editor(VINTAGE, () => problem('unreadable-palette', 422, { detail: 'No text colour reads on every background in dark mode.' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save theme' }))
    expect(await screen.findByText('No text colour reads on every background in dark mode.')).toBeTruthy()
  })
})

describe('ThemeEditor: colours with transparency', () => {
  it('says so, and keeps the transparency when a new colour is picked', () => {
    editor({ ...OURS, definition: withLight({ glow: '#b76e7980' }) })
    const glow = screen.getByLabelText('Light glow')
    expect(document.getElementById(glow.getAttribute('aria-describedby')!)!.textContent).toMatch(/transparency/)
    fireEvent.input(glow, { target: { value: '#112233' } })
    expect(JSON.parse(jsonBox().value).palette.light.glow).toBe('#11223380')
  })
})

describe('ThemeEditor: audio', () => {
  it('offers only the app\'s own songs, never a free-text URL', () => {
    editor()
    const song = screen.getByLabelText('Song')
    expect(song.tagName).toBe('SELECT')
    expect(document.querySelector('input[type="url"]')).toBeNull()
    expect(within(song).getAllByRole('option').map((o) => o.textContent)).toEqual(['No song', ...BUNDLED_SONGS.map((s) => s.label)])
    expect(BUNDLED_SONGS).toHaveLength(2)
    fireEvent.change(song, { target: { value: BUNDLED_SONGS[0]!.path } })
    expect(JSON.parse(jsonBox().value).audio).toMatchObject({ src: BUNDLED_SONGS[0]!.path })
  })
})
