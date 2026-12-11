import { describe, expect, it } from 'vitest'
import type { AdminLayout, AdminMoment, AdminTheme } from '../types'
import { EMPTY_DRAFT } from '../worldForm'
import { buildTestWorld, momentsOfAdmin, pickScenes, type TestScene } from './buildTestWorld'

const THEME = { id: 'aurora-night', name: 'Aurora', definition: { palette: 'p' } } as unknown as TestScene<never>
const LAYOUT = { id: 'wall', name: 'Wall', definition: { layout: 'masonry' } } as unknown as TestScene<never>
const themes = [{ ...THEME, builtIn: true }] as unknown as AdminTheme[]
const layouts = [{ ...LAYOUT, builtIn: true }] as unknown as AdminLayout[]
const MOMENT: AdminMoment = {
  id: 'm1', mediaId: 'MEDIA1', caption: 'Hello', note: 'n', happenedOn: '2026-01-02', place: 'Pune', sortOrder: 3, favourite: true,
  mimeType: 'image/jpeg', width: 4, height: 3, lqip: 'l', dominantColor: '#112233', takenAt: null, lat: 18.5, lng: 73.8,
}

describe('buildTestWorld', () => {
  it('makes an open, silent chapter that leads nowhere, from the draft', () => {
    const world = buildTestWorld({
      draft: { ...EMPTY_DRAFT, title: ' First trip ', slug: 'first-trip', tagline: 'Tag', introText: 'Intro', musicUrl: '/assets/music/a.mp3', themeAccent: '#b3122f', transitionIn: 'shutter', transitionMs: '900', wallpaper: 'aurora' as never },
      moments: [],
      theme: null,
      layout: null,
    })
    expect(world).toMatchObject({
      slug: 'first-trip', title: 'First trip', subtitle: null, tagline: 'Tag', introText: 'Intro', themeAccent: '#b3122f', locked: false,
      musicUrl: null, nextSlug: null, letters: [], moments: [], sceneTheme: null, sceneLayout: null,
      transitionIn: 'shutter', transitionMs: 900, transitionEasing: null, wallpaper: 'aurora',
    })
  })

  it('names a chapter that has no title or slug yet, and drops an accent that is not a colour', () => {
    const world = buildTestWorld({ draft: { ...EMPTY_DRAFT, themeAccent: 'red' }, moments: [], theme: null, layout: null })
    expect(world.title).toBe('Untitled chapter')
    expect(world.slug).toBe('test-chapter')
    expect(world.themeAccent).toBeNull()
  })

  it('carries the theme and layout it is given', () => {
    const world = buildTestWorld({ draft: EMPTY_DRAFT, moments: [], theme: THEME, layout: LAYOUT })
    expect(world.sceneTheme).toBe(THEME)
    expect(world.sceneLayout).toBe(LAYOUT)
  })
})

describe('momentsOfAdmin', () => {
  it("reshapes the admin's moments into the viewer's", () => {
    expect(momentsOfAdmin([MOMENT])).toEqual([
      {
        id: 'm1', sortOrder: 3, caption: 'Hello', note: 'n', happenedOn: '2026-01-02', place: 'Pune', favourite: true,
        media: { mediaId: 'MEDIA1', mimeType: 'image/jpeg', width: 4, height: 3, lqip: 'l', dominantColor: '#112233', takenAt: null },
        lat: 18.5, lng: 73.8,
      },
    ])
  })
})

describe('pickScenes', () => {
  it("uses the ones the chapter's settings name", () => {
    const picked = pickScenes({ ...EMPTY_DRAFT, themeId: 'aurora-night', layoutId: 'wall' }, themes, layouts, {})
    expect(picked.theme?.id).toBe('aurora-night')
    expect(picked.layout?.id).toBe('wall')
  })

  it('has none when nothing is named or the name is unknown', () => {
    expect(pickScenes(EMPTY_DRAFT, themes, layouts, {})).toEqual({ theme: null, layout: null })
    expect(pickScenes({ ...EMPTY_DRAFT, themeId: 'gone' }, themes, layouts, {}).theme).toBeNull()
  })

  it('puts the ones on trial over the chapter’s own', () => {
    const trial = { id: 'aurora-night', name: 'Edited', definition: { palette: 'edited' } } as unknown as TestScene<never>
    const picked = pickScenes({ ...EMPTY_DRAFT, themeId: 'aurora-night' }, themes, layouts, { theme: trial, layout: trial })
    expect(picked.theme).toBe(trial)
    expect(picked.layout).toBe(trial)
  })
})
