// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { experienceApi } from './experienceApi'
import { scenesApi } from './scenesApi'
import { adminApi } from './adminApi'
import { json, makeStore, noContent, route, stubFetch, ULID_A } from '../features/admin/testSupport'
import type { ConfigBundle } from '../features/admin/types'

afterEach(() => vi.unstubAllGlobals())

const BUNDLE: ConfigBundle = {
  format: 'ourstory-config',
  version: 1,
  exportedAt: null,
  themes: [],
  layouts: [],
  chapters: [],
}

const EXPERIENCE = {
  serverTime: '2026-10-01T00:00:00Z',
  appTitle: 'T',
  tagline: null,
  specialDate: null,
  easterEggNicknames: [],
  profiles: [],
  hero: [],
  worlds: [],
}

describe('scenesApi wiring', () => {
  it('sends each call to the contract path, with the CSRF header on mutations', async () => {
    const calls = stubFetch(() => json({}))
    const store = makeStore()
    const list = store.dispatch(scenesApi.endpoints.listThemes.initiate())
    await list
    list.unsubscribe() // so the duplicate's invalidation does not refetch it here
    await store.dispatch(scenesApi.endpoints.duplicateTheme.initiate({ id: 'golden-hour', body: { id: 'ours' } }))
    await store.dispatch(scenesApi.endpoints.resetLayout.initiate('my-bento'))
    await store.dispatch(scenesApi.endpoints.deleteLayout.initiate('my-bento'))
    await store.dispatch(scenesApi.endpoints.importConfig.initiate({ bundle: BUNDLE, dryRun: true }))

    expect(calls.map((c) => `${c.method} ${c.path}${c.search}`)).toEqual([
      'GET /api/admin/themes',
      'POST /api/admin/themes/golden-hour/duplicate',
      'POST /api/admin/layouts/my-bento/reset',
      'DELETE /api/admin/layouts/my-bento',
      'POST /api/admin/config/import?dryRun=true',
    ])
    expect(calls[0]!.headers.get('X-XSRF-TOKEN')).toBeNull()
    for (const call of calls.slice(1)) expect(call.headers.get('X-XSRF-TOKEN')).toBe('test-token')
    expect(calls[1]!.body).toEqual({ id: 'ours' })
    expect(calls[4]!.body).toEqual(BUNDLE)
  })

  it('duplicates with an empty body when no id or name is given', async () => {
    const calls = stubFetch(() => json({}))
    await makeStore().dispatch(scenesApi.endpoints.duplicateLayout.initiate({ id: 'masonry' }))
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/api/admin/layouts/masonry/duplicate', body: {} })
  })
})

describe('scenesApi tags', () => {
  it('a saved theme refetches the theme list and what the viewer sees', async () => {
    let themes = 0
    let experience = 0
    stubFetch(
      route('GET', '/api/admin/themes', () => {
        themes++
        return json([])
      }),
      route('GET', '/api/experience', () => {
        experience++
        return json(EXPERIENCE)
      }),
      route('PUT', '/api/admin/themes/ours', () => json({})),
    )
    const store = makeStore()
    store.dispatch(scenesApi.endpoints.listThemes.initiate())
    store.dispatch(experienceApi.endpoints.getExperience.initiate())
    await vi.waitFor(() => expect([themes, experience]).toEqual([1, 1]))

    await store.dispatch(
      scenesApi.endpoints.updateTheme.initiate({ id: 'ours', body: { name: 'Ours', definition: {} as never } }),
    )
    await vi.waitFor(() => expect([themes, experience]).toEqual([2, 2]))
  })

  it('a chapter save refetches the theme and layout lists (their usedBy changes)', async () => {
    let themes = 0
    let layouts = 0
    stubFetch(
      route('GET', '/api/admin/themes', () => {
        themes++
        return json([])
      }),
      route('GET', '/api/admin/layouts', () => {
        layouts++
        return json([])
      }),
      () => json({}),
    )
    const store = makeStore()
    store.dispatch(scenesApi.endpoints.listThemes.initiate())
    store.dispatch(scenesApi.endpoints.listLayouts.initiate())
    await vi.waitFor(() => expect([themes, layouts]).toEqual([1, 1]))

    await store.dispatch(adminApi.endpoints.updateWorld.initiate({ id: ULID_A, body: { themeId: 'golden-hour' } as never }))
    await vi.waitFor(() => expect([themes, layouts]).toEqual([2, 2]))
  })

  it('a dry-run import refetches nothing; a real one refetches scenes and the viewer', async () => {
    let layouts = 0
    let experience = 0
    stubFetch(
      route('GET', '/api/admin/layouts', () => {
        layouts++
        return json([])
      }),
      route('GET', '/api/experience', () => {
        experience++
        return json(EXPERIENCE)
      }),
      route('POST', '/api/admin/config/import', () => json({ dryRun: true })),
      () => noContent(),
    )
    const store = makeStore()
    store.dispatch(scenesApi.endpoints.listLayouts.initiate())
    store.dispatch(experienceApi.endpoints.getExperience.initiate())
    await vi.waitFor(() => expect([layouts, experience]).toEqual([1, 1]))

    await store.dispatch(scenesApi.endpoints.importConfig.initiate({ bundle: BUNDLE, dryRun: true }))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect([layouts, experience]).toEqual([1, 1])

    await store.dispatch(scenesApi.endpoints.importConfig.initiate({ bundle: BUNDLE, dryRun: false }))
    await vi.waitFor(() => expect([layouts, experience]).toEqual([2, 2]))
  })
})
