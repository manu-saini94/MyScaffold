import type { Moment } from '../../../../types/api'
import { momentDay, periodLabel } from './layoutKit'

export interface PhotoGroup {
  key: string
  /** "July 2021", "2021", or null when the group has no date (a chunk, or undated photos). */
  label: string | null
  /** Indices into the chapter's moments, in story order. */
  indices: number[]
}

/**
 * Consecutive runs of moments in the same month or year, in story order (the owner's order is never re-sorted). An
 * undated moment joins the run before it; undated moments at the start form their own unlabelled group.
 */
export function groupByPeriod(moments: readonly Moment[], by: 'month' | 'year', locale?: string): PhotoGroup[] {
  const groups: PhotoGroup[] = []
  moments.forEach((moment, i) => {
    const day = momentDay(moment)
    const key = day ? (by === 'year' ? day.slice(0, 4) : day.slice(0, 7)) : null
    const last = groups.at(-1)
    if (last && (key === null || key === last.key)) {
      last.indices.push(i)
      return
    }
    groups.push({ key: key ?? `undated-${i}`, label: day ? periodLabel(day, by, locale) : null, indices: [i] })
  })
  return groups
}

/** Rows of `size` photos, in story order. */
export function chunk(count: number, size: number): PhotoGroup[] {
  const step = Math.max(1, Math.floor(size))
  return Array.from({ length: Math.ceil(count / step) }, (_, g) => ({
    key: `chunk-${g}`,
    label: null,
    indices: Array.from({ length: Math.min(step, count - g * step) }, (_, k) => g * step + k),
  }))
}
