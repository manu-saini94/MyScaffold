// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { LazyMotion, MotionGlobalConfig, domMax } from 'motion/react'
import { bootThemeLayers } from '../../../themes/layers'
import { sceneThemeSchema, type ThemeDefinition } from '../../scenes/theme/schema'
import { installDomStubs } from '../../world/test-support'
import { LayoutEditor } from '../LayoutEditor'
import { json, problem, renderAdmin, route, stubFetch, ULID_A } from '../testSupport'
import { ThemeEditor } from '../ThemeEditor'
import type { AdminLayout, AdminTheme, AdminWorld } from '../types'
import { WorldEditor } from '../WorldEditor'
import { parseKeptLayout, parseKeptTheme } from './keptDrafts'
import { writeTestDraft } from './testDraftStore'

vi.mock('../../../worlds/PolaroidTable/index', async () => ({
  default: (await import('../../../worlds/_placeholder/PlaceholderLayout')).PlaceholderLayout,
}))

const AURORA = sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(process.cwd(), '../backend/src/main/resources/scenes/themes/aurora-night.json'), 'utf8'))).definition
const STAMP = '2026-01-01T00:00:00Z'
const THEME: AdminTheme = { id: 'ours', name: 'Ours', builtIn: false, basedOn: 'aurora-night', definition: AURORA, usedBy: [], createdAt: STAMP, updatedAt: STAMP, contrastWarnings: [] }
const LAYOUT: AdminLayout = { id: 'wall', name: 'Wall', builtIn: false, basedOn: 'masonry', definition: { layout: 'masonry' }, usedBy: [], createdAt: STAMP, updatedAt: STAMP }
const WORLD: AdminWorld = {
  id: ULID_A, slug: 'first-trip', title: 'First trip', subtitle: null, tagline: null, layout: 'POLAROID_TABLE', coverMediaId: null, themeAccent: null,
  sortOrder: 0, unlockAt: null, introText: null, outroText: null, musicUrl: null, published: true, momentCount: 1, createdAt: STAMP, updatedAt: STAMP,
}
const MOMENT = {
  id: 'm1', mediaId: 'MEDIA1', caption: 'Photo 1', note: null, happenedOn: null, place: null, sortOrder: 0, favourite: false,
  mimeType: 'image/jpeg', width: 4, height: 3, lqip: null, dominantColor: null, takenAt: null,
}
const withPalette = (light: Partial<ThemeDefinition['palette']['light']>, dark: Partial<ThemeDefinition['palette']['dark']> = {}): ThemeDefinition => ({
  ...AURORA,
  palette: { light: { ...AURORA.palette.light, ...light }, dark: { ...AURORA.palette.dark, ...dark } },
})

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true
})
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false
})
beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  installDomStubs()
  bootThemeLayers()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function server(...first: Parameters<typeof stubFetch>) {
  return stubFetch(
    ...first,
    route('GET', '/api/admin/worlds', () => json([WORLD])),
    route('GET', `/api/admin/worlds/${ULID_A}/moments`, () => json([MOMENT])),
    route('GET', '/api/admin/themes', () => json([])),
    route('GET', '/api/admin/layouts', () => json([])),
    route('GET', '/api/admin/videos', () => json([])),
    route('GET', '/api/admin/media', () => json({ items: [], page: 0, size: 12, total: 0 })),
  )
}
const mount = (ui: React.ReactElement) =>
  renderAdmin(
    <LazyMotion features={domMax} strict>
      {ui}
    </LazyMotion>,
  )
const keep = (kind: 'theme' | 'layout', id: string, name: string, value: unknown, saved: unknown) =>
  writeTestDraft(kind, id, { value: { name, definition: value }, baseline: { name, definition: saved }, open: false })
const tryIt = () => fireEvent.click(screen.getByRole('button', { name: 'Try it full screen' }))
const drawer = () => screen.getByRole('complementary', { name: 'Test controls' })
const applyButton = () => within(drawer()).getByRole<HTMLButtonElement>('button', { name: /^Apply/ })

describe('a kept draft with an invalid value', () => {
  const halfTyped = withPalette({ bg: '#12' })

  it('is accepted by the parser; only an unusable shape is not', () => {
    const parse = (definition: unknown) => parseKeptTheme({ name: 'Mine', definition })
    expect(parse(halfTyped)?.definition.palette.light.bg).toBe('#12')
    expect(parse({ ...AURORA, background: { type: 'image', value: { light: '', dark: '' } } })).not.toBeNull()
    expect(parse({ ...AURORA, palette: {} })).toBeNull()
    expect(parse({ ...AURORA, palette: null })).toBeNull()
    expect(parse({ ...AURORA, background: { type: 'hologram' } })).toBeNull()
    expect(parse({ ...AURORA, frame: 'tulip-field' })).toBeNull()
    expect(parse({ ...AURORA, ambient: { ...AURORA.ambient, density: null } })).toBeNull()
    expect(parse('nonsense')).toBeNull()
    expect(parseKeptLayout({ name: 'Wall', definition: { layout: 'masonry', params: { columns: 99 } } })).not.toBeNull()
    expect(parseKeptLayout({ name: 'Wall', definition: { layout: 'not-a-layout' } })).toBeNull()
  })

  it('comes back into the theme editor with its field error', () => {
    server()
    keep('theme', 'ours', 'Ours', halfTyped, AURORA)
    mount(<ThemeEditor theme={THEME} />)
    expect(screen.getByText('#12')).toBeTruthy()
    expect(document.querySelector('[aria-invalid="true"]')).not.toBeNull()
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save theme' }).disabled).toBe(true)
    expect(screen.getByText(/unsaved draft from earlier in this tab was restored/)).toBeTruthy()
  })

  it('comes back into the layout editor too', () => {
    server()
    keep('layout', 'wall', 'Wall', { layout: 'masonry', params: { columns: 99 } }, LAYOUT.definition)
    mount(<LayoutEditor layout={LAYOUT} />)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save layout' }).disabled).toBe(true)
    expect(screen.getByText(/was restored/)).toBeTruthy()
  })

  it('says so when the kept draft cannot be used at all', () => {
    server()
    keep('theme', 'ours', 'Ours', { palette: {} }, AURORA)
    mount(<ThemeEditor theme={THEME} />)
    expect(screen.getByText(/could not be read and was discarded/)).toBeTruthy()
    expect(sessionStorage.length).toBe(0)
  })
})

describe('Apply on a draft that cannot be saved', () => {
  it.each([
    ['an empty name', 'ours', '', AURORA, /needs a name/],
    ['an invalid value', 'ours', 'Ours', withPalette({ bg: '#12' }), /not valid yet/],
    ['an unreadable palette', 'ours', 'Ours', withPalette({}, { bg: '#ffffff', surface: '#000000' }), /no text colour reads/i],
  ])('is off, and the drawer says why: %s', (_case, id, name, definition, reason) => {
    server()
    writeTestDraft('theme', id, { value: { name, definition }, baseline: { name: 'Ours', definition: AURORA }, open: false })
    mount(<ThemeEditor theme={THEME} />)
    tryIt()
    expect(applyButton().disabled).toBe(true)
    expect(within(drawer()).getByText(reason)).toBeTruthy()
  })

  it('is off in the layout editor, and on again once fixed', () => {
    server()
    mount(<LayoutEditor layout={LAYOUT} />)
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: ' ' } })
    tryIt()
    expect(applyButton().disabled).toBe(true)
    expect(within(drawer()).getByText(/needs a name/)).toBeTruthy()
    fireEvent.click(within(drawer()).getByRole('button', { name: 'Back to editor' }))
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Mine' } })
    tryIt()
    expect(applyButton().disabled).toBe(false)
    expect(within(drawer()).queryByText(/Apply is off/)).toBeNull()
  })
})

describe('the chapter test', () => {
  const NOTE = /unsaved photo changes/

  it('says when photo edits are pending, and not otherwise', async () => {
    server()
    mount(<WorldEditor world={WORLD} />)
    const remove = await screen.findByRole('button', { name: /^Remove/, hidden: true })
    tryIt()
    expect(within(drawer()).queryByText(NOTE)).toBeNull()
    fireEvent.click(within(drawer()).getByRole('button', { name: 'Back to editor' }))
    fireEvent.click(remove)
    tryIt()
    expect(within(drawer()).getByText(NOTE)).toBeTruthy()
  })

  it('shows a failed photo request as an error with a retry, not as an empty chapter', async () => {
    let fail = true
    server(route('GET', `/api/admin/worlds/${ULID_A}/moments`, () => (fail ? problem('boom', 500) : json([MOMENT]))))
    mount(<WorldEditor world={WORLD} />)
    tryIt()
    const failed = await screen.findByTestId('test-photos-error')
    fail = false
    fireEvent.click(within(failed).getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(screen.queryByTestId('test-photos-error')).toBeNull())
  })
})
