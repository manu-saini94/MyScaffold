import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CLIP_FILTERS, CLIP_TRANSITIONS, FILTER_CSS, FILTER_LABELS, TRANSITION_LABELS, playedWindow } from './reel'

// the same file ClipVocabularyParityTest pins to the server's enums
const FILE = new URL('../../../../backend/src/test/resources/clip-vocabulary.json', import.meta.url)

describe('reel vocabulary parity with the server', () => {
  it('lists the same filters and transitions, each with a label', () => {
    const listed = JSON.parse(readFileSync(FILE, 'utf8')) as { filters: string[]; transitions: string[] }
    expect(listed.filters).toEqual([...CLIP_FILTERS])
    expect(listed.transitions).toEqual([...CLIP_TRANSITIONS])
    expect(Object.keys(FILTER_LABELS)).toEqual([...CLIP_FILTERS])
    expect(Object.keys(FILTER_CSS)).toEqual([...CLIP_FILTERS])
    expect(Object.keys(TRANSITION_LABELS)).toEqual([...CLIP_TRANSITIONS])
  })
})

describe('playedWindow', () => {
  it('is the whole file without a trim', () => {
    expect(playedWindow({})).toEqual({ start: 0, end: null })
  })

  it('is the trim in seconds', () => {
    expect(playedWindow({ effects: { filter: 'NONE', transition: 'CUT', trimStartMs: 1500, trimEndMs: 3000 } })).toEqual({ start: 1.5, end: 3 })
  })
})
