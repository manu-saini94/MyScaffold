// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { layoutDefinitionSchema, type LayoutDefinition } from '../scenes/layouts/schema'
import { issuesOf, parseDraftText, setAt, useSceneDraft } from './sceneDraft'

const schema = layoutDefinitionSchema
const MASONRY: LayoutDefinition = { layout: 'masonry', params: { columns: 3 } }

describe('scene draft helpers', () => {
  it('reads JSON text: a syntax error is one issue at the root, a schema error keeps its path', () => {
    expect(parseDraftText(schema, '{"layout": ').issues).toEqual([{ path: '', message: expect.stringMatching(/^Not valid JSON/) }])
    const bad = parseDraftText(schema, '{"layout":"masonry","params":{"columns":0}}')
    expect(bad.value).toBeUndefined()
    expect(bad.issues).toEqual([{ path: 'params.columns', message: expect.stringContaining('>=1') }])
    expect(parseDraftText(schema, JSON.stringify(MASONRY))).toEqual({ value: MASONRY, issues: [] })
  })

  it('reports the issues of a value by path', () => {
    expect(issuesOf(schema, { layout: 'nope' })).toEqual([{ path: 'layout', message: expect.any(String) }])
  })

  it('sets a nested value without touching the original', () => {
    const before = { a: { b: 1, c: [1, 2] } }
    const after = setAt(before, ['a', 'c', 1], 5)
    expect(after).toEqual({ a: { b: 1, c: [1, 5] } })
    expect(before.a.c[1]).toBe(2)
    expect(setAt(before, ['a', 'b'], undefined)).toEqual({ a: { c: [1, 2] } })
  })
})

describe('useSceneDraft: two-way sync', () => {
  it('a form edit rewrites the JSON, and a valid JSON edit updates the form value', () => {
    const { result } = renderHook(() => useSceneDraft(schema, MASONRY))
    act(() => result.current.edit(['params', 'columns'], 4))
    expect(JSON.parse(result.current.text)).toEqual({ layout: 'masonry', params: { columns: 4 } })

    act(() => result.current.setText('{"layout":"timeline"}'))
    expect(result.current.value).toEqual({ layout: 'timeline' })
    expect(result.current.jsonIssues).toEqual([])
    expect(result.current.valid).toBe(true)
  })

  it('an invalid JSON edit keeps the text, shows its issues and holds the form on the last valid value', () => {
    const { result } = renderHook(() => useSceneDraft(schema, MASONRY))
    act(() => result.current.setText('{"layout":"masonry","params":{"columns":99}}'))
    expect(result.current.text).toBe('{"layout":"masonry","params":{"columns":99}}')
    expect(result.current.jsonIssues.map((i) => i.path)).toEqual(['params.columns'])
    expect(result.current.value).toEqual(MASONRY)
    expect(result.current.valid).toBe(false)
  })

  it('a form edit that breaks the schema is flagged by field', () => {
    const { result } = renderHook(() => useSceneDraft(schema, MASONRY))
    act(() => result.current.edit(['params', 'columns'], 0))
    expect(result.current.fieldErrors['params.columns']).toMatch(/>=1/)
    expect(result.current.valid).toBe(false)
  })
})
