import { localDay } from '../scenes/layouts/shared/localDay'
import type { AdminMedia, AdminMoment, MomentInput } from './types'

/** What the surrounding chapter editor needs to know: for its unsaved warning, save button and tab marker. */
export interface MomentsStatus {
  dirty: boolean
  saving: boolean
  problems: number
}

export const CLEAN_MOMENTS: MomentsStatus = { dirty: false, saving: false, problems: 0 }

/** A moment as edited on screen. `key` is stable across reorders (dnd-kit needs it); texts are never null. */
export interface EditableMoment {
  key: string
  mediaId: string
  caption: string
  note: string
  happenedOn: string
  place: string
  favourite: boolean
}

export function fromServer(moment: AdminMoment): EditableMoment {
  return {
    key: moment.id,
    mediaId: moment.mediaId,
    caption: moment.caption ?? '',
    note: moment.note ?? '',
    happenedOn: moment.happenedOn ?? '',
    place: moment.place ?? '',
    favourite: moment.favourite,
  }
}

export function fromMedia(media: AdminMedia): EditableMoment {
  // the day on the owner's clock, the one every layout shows; never the UTC day of the instant
  const date = localDay(media.takenAt) ?? ''
  return {
    key: `new-${media.id}`,
    mediaId: media.id,
    caption: '',
    note: '',
    happenedOn: date,
    place: '',
    favourite: false,
  }
}

const orNull = (value: string): string | null => (value.trim() === '' ? null : value)

/** Body items of PUT /admin/worlds/{id}/moments; array order is the display order. */
export function toMomentInputs(items: readonly EditableMoment[]): MomentInput[] {
  return items.map((m) => ({
    mediaId: m.mediaId,
    caption: orNull(m.caption),
    note: orNull(m.note),
    happenedOn: orNull(m.happenedOn),
    place: orNull(m.place),
    favourite: m.favourite,
  }))
}

/** Whether two lists would send the same body: how the editor knows there is something unsaved. */
export function sameMoments(a: readonly EditableMoment[], b: readonly EditableMoment[]): boolean {
  return JSON.stringify(toMomentInputs(a)) === JSON.stringify(toMomentInputs(b))
}

/** New array with the item at `from` moved to `to`. Out-of-range moves return the input unchanged. */
export function move<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return [...items]
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item as T)
  return next
}
