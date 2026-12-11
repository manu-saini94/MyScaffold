import { describe, expect, it } from 'vitest'
import type { AdminWorld } from './types'
import { EMPTY_DRAFT, GITHUB_MUSIC_ERROR, draftFromWorld, fromLocalInput, sameSavedChapter, slugify, toLocalInput, toWorldRequest, validateDraft } from './worldForm'

describe('sameSavedChapter', () => {
  it('ignores trimming and the spelling of the unlock instant, not a real change', () => {
    const typed = { ...EMPTY_DRAFT, title: 'Trip ', unlockAt: toLocalInput('2026-03-01T10:00:00Z') }
    const readBack = { ...typed, title: 'Trip', unlockAtSource: '2026-03-01T10:00:00Z' }
    expect(sameSavedChapter(typed, readBack)).toBe(true)
    expect(sameSavedChapter(typed, { ...readBack, title: 'Other' })).toBe(false)
  })
})

describe('slugify', () => {
  it('makes kebab-case slugs', () => {
    expect(slugify('Our First Trip!')).toBe('our-first-trip')
    expect(slugify('  --Café  ')).toBe('cafe')
  })
})

describe('validateDraft', () => {
  it('requires a title and a kebab-case slug', () => {
    expect(validateDraft(EMPTY_DRAFT)).toMatchObject({ title: expect.any(String), slug: expect.any(String) })
    expect(validateDraft({ ...EMPTY_DRAFT, title: 'T', slug: 'Bad Slug' }).slug).toBeDefined()
    expect(validateDraft({ ...EMPTY_DRAFT, title: 'T', slug: 'good-slug' })).toEqual({})
  })

  it('checks accent colour and music link', () => {
    const base = { ...EMPTY_DRAFT, title: 'T', slug: 's' }
    expect(validateDraft({ ...base, themeAccent: 'red' }).themeAccent).toBeDefined()
    expect(validateDraft({ ...base, themeAccent: '#b3122f' })).toEqual({})
    expect(validateDraft({ ...base, musicUrl: 'http://x.example' }).musicUrl).toBeDefined()
  })

  it('accepts an https link or a bundled song path for music, nothing else', () => {
    const base = { ...EMPTY_DRAFT, title: 'T', slug: 's' }
    expect(validateDraft({ ...base, musicUrl: 'https://music.test/a.mp3' })).toEqual({})
    expect(validateDraft({ ...base, musicUrl: '/assets/music/kadhalar-dhinam-theme.mp3' })).toEqual({})
    expect(validateDraft({ ...base, musicUrl: ' /assets/music/a.mp3 ' })).toEqual({})
    for (const bad of ['/assets/music/../x.mp3', '//evil/x.mp3', '/assets/music/a.mp3?x', 'https://u@h.test/a.mp3']) {
      expect(validateDraft({ ...base, musicUrl: bad }).musicUrl, bad).toBe(
        'Use an https:// link or a song path like /assets/music/your-song.mp3',
      )
    }
  })

  it('refuses a GitHub link with a hint to pick a bundled song', () => {
    const base = { ...EMPTY_DRAFT, title: 'T', slug: 's' }
    for (const link of ['https://github.com/u/r/blob/main/frontend/mp3/a.mp3', 'https://raw.githubusercontent.com/u/r/main/a.mp3']) {
      expect(validateDraft({ ...base, musicUrl: link }).musicUrl, link).toBe(GITHUB_MUSIC_ERROR)
      expect(GITHUB_MUSIC_ERROR).toMatch(/GitHub/)
    }
  })
})

describe('toWorldRequest', () => {
  it('sends an empty unlock time as null so a PUT clears the lock, and always sends published', () => {
    const body = toWorldRequest({ ...EMPTY_DRAFT, title: ' T ', slug: 's', published: false })
    expect(body.unlockAt).toBeNull()
    expect(body.published).toBe(false)
    expect(body.title).toBe('T')
    expect(body.subtitle).toBeNull()
  })

  it('round-trips the unlock time through the local input', () => {
    const iso = '2027-02-13T18:30:00.000Z'
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso)
  })
})

describe('unlockAt with seconds', () => {
  const world = { slug: 's', title: 'T', layout: 'FILM_STRIP', published: true, unlockAt: '2027-02-13T18:30:45Z' } as AdminWorld

  it('keeps the original instant while the input is untouched', () => {
    expect(toWorldRequest(draftFromWorld(world)).unlockAt).toBe('2027-02-13T18:30:45Z')
  })

  it('uses the edited value once the input changes, and null once cleared', () => {
    const draft = draftFromWorld(world)
    expect(toWorldRequest({ ...draft, unlockAt: '2027-03-01T09:15' }).unlockAt).toBe(fromLocalInput('2027-03-01T09:15'))
    expect(toWorldRequest({ ...draft, unlockAt: '' }).unlockAt).toBeNull()
  })
})

describe('chapter scene settings', () => {
  const base = { ...EMPTY_DRAFT, title: 'T', slug: 's' }

  it('sends every scene field, null for none, so a PUT clears what was stored', () => {
    expect(toWorldRequest(base)).toMatchObject({
      themeId: null,
      layoutId: null,
      transitionIn: null,
      transitionMs: null,
      transitionEasing: null,
    })
    const picked = { ...base, themeId: 'love-letter', layoutId: 'film-strip', transitionIn: 'portal', transitionMs: '1500', transitionEasing: 'ease-out' } as const
    expect(toWorldRequest(picked)).toMatchObject({
      themeId: 'love-letter',
      layoutId: 'film-strip',
      transitionIn: 'portal',
      transitionMs: 1500,
      transitionEasing: 'ease-out',
    })
  })

  it('loads the stored settings into the draft', () => {
    const world = { slug: 's', title: 'T', layout: 'FILM_STRIP', published: true, unlockAt: null, themeId: 'aurora-night', transitionMs: 900 } as AdminWorld
    expect(draftFromWorld(world)).toMatchObject({ themeId: 'aurora-night', layoutId: '', transitionMs: '900', transitionEasing: '' })
  })

  it('sends the wallpaper, null for none (the theme background or the plain look), and loads it back', () => {
    expect(toWorldRequest(base).wallpaper).toBeNull()
    expect(toWorldRequest({ ...base, wallpaper: 'lotus-pond' }).wallpaper).toBe('lotus-pond')
    const world = { slug: 's', title: 'T', layout: 'FILM_STRIP', published: true, unlockAt: null, wallpaper: 'sakura-spring' } as AdminWorld
    expect(draftFromWorld(world).wallpaper).toBe('sakura-spring')
    expect(draftFromWorld({ ...world, wallpaper: null }).wallpaper).toBe('')
  })

  it('accepts a duration within the engine bounds only', () => {
    expect(validateDraft({ ...base, transitionMs: '1200' })).toEqual({})
    for (const bad of ['50', '7000', '1.5', 'fast']) expect(validateDraft({ ...base, transitionMs: bad }).transitionMs, bad).toBeDefined()
  })
})
