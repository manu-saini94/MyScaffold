// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import { bootThemeLayers } from '../../themes/layers'
import { sceneThemeSchema } from '../scenes/theme/schema'
import { ChapterPreview } from './ChapterPreview'
import { json, renderAdmin, route, stubFetch, ULID_A, ULID_B } from './testSupport'
import { EMPTY_DRAFT } from './worldForm'

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const AURORA = sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, 'aurora-night.json'), 'utf8'))).definition
const scene = (id: string, definition: unknown) => ({ id, name: id, builtIn: true, basedOn: null, usedBy: [], definition })

beforeEach(() => {
  localStorage.clear()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  bootThemeLayers()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('ChapterPreview', () => {
  it("draws the chapter's title in its chosen theme, with the chapter's own photos, and offers the replay", async () => {
    const calls = stubFetch(
      route('GET', '/api/admin/themes', () => json([scene('aurora-night', AURORA)])),
      route('GET', '/api/admin/layouts', () => json([scene('masonry', { layout: 'masonry' })])),
      route('GET', `/api/admin/worlds/${ULID_A}/moments`, () =>
        json([{ id: ULID_B, mediaId: ULID_B, caption: 'Hello', note: null, happenedOn: null, place: null, sortOrder: 1, favourite: false, mimeType: 'image/jpeg', width: 4, height: 3, lqip: null, dominantColor: null, takenAt: null }]),
      ),
      route('GET', '/api/admin/media', () => json({ items: [], page: 0, size: 12, total: 0 })),
    )
    renderAdmin(<ChapterPreview worldId={ULID_A} draft={{ ...EMPTY_DRAFT, title: 'First trip', themeId: 'aurora-night', layoutId: 'masonry', transitionIn: 'shutter' }} />)
    const region = await screen.findByRole('region', { name: 'Chapter preview' })
    const headings = await within(region).findAllByRole('heading', { level: 1, name: 'First trip' })
    expect(headings).toHaveLength(2)
    await vi.waitFor(() =>
      expect([...region.querySelectorAll<HTMLElement>('[data-theme-scope]')].map((s) => s.style.getPropertyValue('--scene-bg'))).toEqual([
        AURORA.palette.light.bg,
        AURORA.palette.dark.bg,
      ]),
    )
    expect(within(region).getByRole('button', { name: 'Play transition' })).toBeTruthy()
    expect(calls.some((c) => c.path === `/api/admin/worlds/${ULID_A}/moments`)).toBe(true)
  })

  it('a chapter without a theme previews the plain look', async () => {
    stubFetch(
      route('GET', '/api/admin/themes', () => json([])),
      route('GET', '/api/admin/layouts', () => json([])),
      route('GET', '/api/admin/media', () => json({ items: [], page: 0, size: 12, total: 0 })),
    )
    renderAdmin(<ChapterPreview draft={{ ...EMPTY_DRAFT, title: 'New one' }} />)
    const region = await screen.findByRole('region', { name: 'Chapter preview' })
    expect(within(region).getAllByRole('heading', { level: 1, name: 'New one' })).toHaveLength(2)
    expect(region.querySelector('[data-theme-scope]')).toBeNull()
  })
})
