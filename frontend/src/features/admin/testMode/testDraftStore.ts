/**
 * The unsaved draft of a full-screen test, kept for the tab session (sessionStorage): leaving the test, reloading or
 * walking away from the editor and back finds the same edits. Nothing here reaches the server; Apply does that.
 * One entry per editor (kind + id), dropped by Discard, by a save, by "Leave without saving", and when the draft equals
 * what is saved. Each entry records its baseline, the saved data the draft started from: when the saved data has since
 * changed (or the entry has no baseline), the editor drops the draft instead of laying it over the newer version.
 */
export type TestKind = 'theme' | 'layout' | 'chapter'

const PREFIX = 'our-story-test-draft'

export interface StoredTest<T> {
  value: T
  /** The saved data `value` started from; absent when the entry cannot tell, which makes it stale. */
  baseline?: T
  /** The full-screen test was open: the editor opens it again after a reload (not after in-app navigation). */
  open: boolean
}

const keyOf = (kind: TestKind, id: string) => `${PREFIX}:${kind}:${id}`

/** A stored draft that passes `parse` (null for a value it does not accept), or null: nothing stored, unreadable, stale. */
export function readTestDraft<T>(kind: TestKind, id: string, parse: (raw: unknown) => T | null): StoredTest<T> | null {
  try {
    const text = sessionStorage.getItem(keyOf(kind, id))
    if (!text) return null
    const stored: unknown = JSON.parse(text)
    if (typeof stored !== 'object' || stored === null) return null
    const { value, baseline, open } = stored as { value?: unknown; baseline?: unknown; open?: unknown }
    const parsed = parse(value)
    if (parsed === null) return null
    const from = baseline === undefined ? null : parse(baseline)
    return { value: parsed, ...(from === null ? {} : { baseline: from }), open: open === true }
  } catch {
    return null
  }
}

/** Whether anything is stored for this editor, readable or not. */
export function hasTestDraft(kind: TestKind, id: string): boolean {
  try {
    return sessionStorage.getItem(keyOf(kind, id)) !== null
  } catch {
    return false
  }
}

/** Keeps the draft. A full or blocked store is not an error: the draft then lives in the editor only. */
export function writeTestDraft<T>(kind: TestKind, id: string, stored: StoredTest<T>): void {
  try {
    sessionStorage.setItem(keyOf(kind, id), JSON.stringify(stored))
  } catch {
    /* private mode or quota: the editor still holds the draft in memory */
  }
}

/** Marks the kept test as closed, leaving the draft: the editor was left from inside the app, not reloaded. */
export function closeTestDraft(kind: TestKind, id: string): void {
  try {
    const text = sessionStorage.getItem(keyOf(kind, id))
    if (text) sessionStorage.setItem(keyOf(kind, id), JSON.stringify({ ...(JSON.parse(text) as object), open: false }))
  } catch {
    /* unreadable or blocked: readTestDraft will not restore it either */
  }
}

export function clearTestDraft(kind: TestKind, id: string): void {
  try {
    sessionStorage.removeItem(keyOf(kind, id))
  } catch {
    /* nothing to drop */
  }
}
