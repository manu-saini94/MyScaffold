// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sceneThemeSchema } from '../../scenes/theme/schema'
import { EMPTY_DRAFT } from '../worldForm'
import { parseKeptChapter, parseKeptLayout, parseKeptTheme } from './keptDrafts'
import { clearTestDraft, readTestDraft, writeTestDraft } from './testDraftStore'

const THEME = sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(process.cwd(), '../backend/src/main/resources/scenes/themes/aurora-night.json'), 'utf8'))).definition
const same = <T>(raw: unknown): T | null => raw as T

beforeEach(() => sessionStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('testDraftStore', () => {
  it('keeps a draft and whether the test was open, per editor', () => {
    writeTestDraft('chapter', 'a', { value: { title: 'One' }, open: true })
    writeTestDraft('chapter', 'b', { value: { title: 'Two' }, open: false })
    expect(readTestDraft('chapter', 'a', same)).toEqual({ value: { title: 'One' }, open: true })
    expect(readTestDraft('chapter', 'b', same)).toEqual({ value: { title: 'Two' }, open: false })
    expect(readTestDraft('theme', 'a', same)).toBeNull()
  })

  it('keeps nothing in localStorage: the draft lasts the tab session only', () => {
    writeTestDraft('theme', 'x', { value: { a: 1 }, open: false })
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(1)
  })

  it('clear drops one editor and leaves the rest', () => {
    writeTestDraft('layout', 'a', { value: 1, open: false })
    writeTestDraft('layout', 'b', { value: 2, open: false })
    clearTestDraft('layout', 'a')
    expect(readTestDraft('layout', 'a', same)).toBeNull()
    expect(readTestDraft('layout', 'b', same)?.value).toBe(2)
  })

  it('drops what is unreadable, not an object, or refused by the parser', () => {
    sessionStorage.setItem('our-story-test-draft:chapter:a', '{not json')
    expect(readTestDraft('chapter', 'a', same)).toBeNull()
    sessionStorage.setItem('our-story-test-draft:chapter:a', '"text"')
    expect(readTestDraft('chapter', 'a', same)).toBeNull()
    writeTestDraft('chapter', 'a', { value: { title: 1 }, open: true })
    expect(readTestDraft('chapter', 'a', () => null)).toBeNull()
  })

  it('a blocked store is not an error: writes and reads quietly do nothing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => writeTestDraft('chapter', 'a', { value: 1, open: true })).not.toThrow()
    expect(readTestDraft('chapter', 'a', same)).toBeNull()
    expect(() => clearTestDraft('chapter', 'a')).not.toThrow()
  })
})

describe('kept draft parsers', () => {
  it('accept a whole chapter draft and refuse a missing or mistyped field', () => {
    expect(parseKeptChapter({ ...EMPTY_DRAFT, title: 'Kept' })?.title).toBe('Kept')
    expect(parseKeptChapter({ ...EMPTY_DRAFT, unlockAtSource: '2026-01-01T00:00:00Z' })?.unlockAtSource).toBe('2026-01-01T00:00:00Z')
    const missing = Object.fromEntries(Object.entries(EMPTY_DRAFT).filter(([key]) => key !== 'title'))
    expect(parseKeptChapter(missing)).toBeNull()
    expect(parseKeptChapter({ ...EMPTY_DRAFT, published: 'yes' })).toBeNull()
    expect(parseKeptChapter({ ...EMPTY_DRAFT, unlockAtSource: {} })).toBeNull()
    expect(parseKeptChapter(null)).toBeNull()
    expect(parseKeptChapter([])).toBeNull()
  })

  it('accept a named theme or layout that passes its schema and refuse the rest', () => {
    expect(parseKeptTheme({ name: 'Mine', definition: THEME })?.name).toBe('Mine')
    expect(parseKeptTheme({ name: 'Mine', definition: { palette: {} } })).toBeNull()
    expect(parseKeptTheme({ definition: THEME })).toBeNull()
    expect(parseKeptLayout({ name: 'Wall', definition: { layout: 'masonry' } })?.definition.layout).toBe('masonry')
    expect(parseKeptLayout({ name: 'Wall', definition: { layout: 'not-a-layout' } })).toBeNull()
  })
})
