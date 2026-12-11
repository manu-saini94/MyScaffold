import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { clearTestDraft, closeTestDraft, hasTestDraft, readTestDraft, writeTestDraft, type StoredTest, type TestKind } from './testDraftStore'

/** Key order and null versus absent do not count: the server writes a definition its own way. */
const canonical = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonical)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== null && v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => [k, canonical(v)]),
  )
}

/** Whether two plain (JSON) values hold the same data. */
export const sameData = (a: unknown, b: unknown): boolean => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b))

/** What the editor tells the user about the tab's kept draft. */
export type KeptNotice = 'restored' | 'discarded' | 'unreadable' | null

interface Opening<T> {
  /** Unsaved edits to lay over the saved data, or null. */
  restored: T | null
  notice: KeptNotice
  open: boolean
}

/** What to do with the kept entry, given what is saved now. */
function openKept<T>(stored: StoredTest<T> | null, saved: T, same: (a: T, b: T) => boolean): Opening<T> {
  if (!stored) return { restored: null, notice: null, open: false }
  const { value, baseline, open } = stored
  // no edits of the user's in it (it was kept because the test was open): the saved data stands, whatever it is now
  if (same(value, saved) || (baseline !== undefined && same(value, baseline))) return { restored: null, notice: null, open }
  if (baseline === undefined || !same(baseline, saved)) return { restored: null, notice: 'discarded', open: false }
  return { restored: value, notice: 'restored', open }
}

export interface TestSession<T> {
  /** What the tab kept for this editor, read once when the editor opens. */
  restored: T | null
  notice: KeptNotice
  dismissNotice: () => void
  /** The full-screen test is open (it comes back open after a reload). */
  testing: boolean
  /** The test has been opened from this editor in this tab: only then is the draft worth keeping. */
  used: boolean
  setTesting: (open: boolean) => void
  /** Forgets the kept draft for good: nothing writes it again while this editor lasts. */
  drop: () => void
  dropped: RefObject<boolean>
}

/**
 * Reads the kept draft once, checks it against `saved`, and tracks whether the full-screen test is open. Leaving the
 * editor from inside the app closes the kept test, so only a reload brings it back open.
 */
export function useTestSession<T>(
  kind: TestKind,
  id: string,
  parse: (raw: unknown) => T | null,
  saved: T,
  same: (a: T, b: T) => boolean = sameData,
): TestSession<T> {
  const [opening] = useState((): Opening<T> => {
    const stored = readTestDraft(kind, id, parse)
    if (!stored && hasTestDraft(kind, id)) return { restored: null, notice: 'unreadable', open: false }
    return openKept(stored, parse(saved) ?? saved, same)
  })
  const [notice, setNotice] = useState(opening.notice)
  const [testing, setOpen] = useState(opening.open)
  const [used, setUsed] = useState(opening.restored !== null || opening.open)
  const dropped = useRef(false)
  const setTesting = useCallback((open: boolean) => {
    setOpen(open)
    if (open) setUsed(true)
  }, [])
  const dismissNotice = useCallback(() => setNotice(null), [])
  const drop = useCallback(() => {
    dropped.current = true
    clearTestDraft(kind, id)
  }, [kind, id])
  // a reload runs no cleanup, so this only fires on in-app navigation
  useEffect(() => () => closeTestDraft(kind, id), [kind, id])
  return { restored: opening.restored, notice, dismissNotice, testing, used, setTesting, drop, dropped }
}

/**
 * Keeps `value`, with the saved data it started from, while the test is open, and while the test has been used and the
 * value differs from what is saved; drops it otherwise (a save or a discard makes the two equal). An editor the test was
 * never opened from keeps nothing, so plain editing and the unsaved-changes warning behave as they always did.
 */
export function usePersistTestDraft<T>(
  kind: TestKind,
  id: string,
  value: T,
  baseline: T,
  dirty: boolean,
  { testing, used, dropped }: Pick<TestSession<T>, 'testing' | 'used' | 'dropped'>,
): void {
  useEffect(() => {
    if (dropped.current) return
    if (testing || (used && dirty)) writeTestDraft(kind, id, { value, baseline, open: testing })
    else clearTestDraft(kind, id)
  }, [kind, id, value, baseline, dirty, testing, used, dropped])
}
