import { useCallback, useMemo, useState } from 'react'
import type { z } from 'zod'

/** One schema problem, by dotted path (`palette.light.bg`, `overlays.0.intensity`; '' for the whole value). */
export interface DraftIssue {
  path: string
  message: string
}

type Key = string | number

const pathOf = (path: readonly PropertyKey[]) => path.map(String).join('.')

export function issuesOf(schema: z.ZodType, value: unknown): DraftIssue[] {
  const result = schema.safeParse(value)
  return result.success ? [] : result.error.issues.map((i) => ({ path: pathOf(i.path), message: i.message }))
}

/** The Advanced JSON text as a definition: the parsed value when it is valid JSON AND passes the schema. */
export function parseDraftText<D>(schema: z.ZodType<D>, text: string): { value?: D; issues: DraftIssue[] } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (error) {
    return { issues: [{ path: '', message: `Not valid JSON: ${error instanceof Error ? error.message : 'parse error'}` }] }
  }
  const result = schema.safeParse(raw)
  if (result.success) return { value: result.data, issues: [] }
  return { issues: result.error.issues.map((i) => ({ path: pathOf(i.path), message: i.message })) }
}

/** `value` with `path` set to `next` (undefined removes the key), copied along the path; the original is untouched. */
export function setAt<T>(value: T, path: readonly Key[], next: unknown): T {
  if (path.length === 0) return next as T
  const [head, ...rest] = path
  const base = (value ?? (typeof head === 'number' ? [] : {})) as Record<Key, unknown> | unknown[]
  if (Array.isArray(base)) {
    const copy = [...base]
    copy[head as number] = setAt(copy[head as number], rest, next)
    return copy as T
  }
  const copy: Record<Key, unknown> = { ...base }
  const child = setAt(copy[head!], rest, next)
  if (child === undefined) delete copy[head!]
  else copy[head!] = child
  return copy as T
}

const stringify = (value: unknown) => JSON.stringify(value, null, 2)

export interface SceneDraft<D> {
  /** What the form shows: the latest form value, or the last valid JSON. */
  value: D
  /** The Advanced JSON text. */
  text: string
  /** Problems of the JSON text; while there are any, the form holds still (it shows `value`). */
  jsonIssues: DraftIssue[]
  /** Schema problems of the form value, by path (the form shows them next to their fields). */
  fieldErrors: Record<string, string>
  /** The draft can be saved: the JSON parses and the value passes the schema. */
  valid: boolean
  edit: (path: readonly Key[], next: unknown) => void
  replace: (next: D) => void
  /** `replace`, but only while the text is still `sentText`: a save's answer never overwrites later edits. */
  settle: (sentText: string, saved: D) => void
  setText: (text: string) => void
}

/**
 * The editors' draft, kept in two-way sync: a form edit rewrites the JSON text; a JSON edit that parses and passes
 * the schema becomes the form's value, one that does not stays as typed with its issues listed (the form waits).
 */
export function useSceneDraft<D>(schema: z.ZodType<D>, initial: D): SceneDraft<D> {
  const [state, setState] = useState(() => ({ value: initial, text: stringify(initial), jsonIssues: [] as DraftIssue[] }))

  const replace = useCallback((next: D) => setState({ value: next, text: stringify(next), jsonIssues: [] }), [])
  const settle = useCallback(
    (sentText: string, saved: D) => setState((s) => (s.text === sentText ? { value: saved, text: stringify(saved), jsonIssues: [] } : s)),
    [],
  )
  const edit = useCallback(
    (path: readonly Key[], next: unknown) =>
      setState((s) => {
        const value = setAt(s.value, path, next)
        return { value, text: stringify(value), jsonIssues: [] }
      }),
    [],
  )
  const setText = useCallback(
    (text: string) =>
      setState((s) => {
        const parsed = parseDraftText(schema, text)
        return { value: parsed.value ?? s.value, text, jsonIssues: parsed.issues }
      }),
    [schema],
  )

  const fieldErrors = useMemo(() => {
    const out: Record<string, string> = {}
    for (const issue of issuesOf(schema, state.value)) out[issue.path] ??= issue.message
    return out
  }, [schema, state.value])

  return {
    ...state,
    fieldErrors,
    valid: state.jsonIssues.length === 0 && Object.keys(fieldErrors).length === 0,
    edit,
    replace,
    settle,
    setText,
  }
}
