import { useMemo } from 'react'
import { useListMediaQuery } from '../../services/adminApi'
import { SAMPLE_PHOTO_MAX, type SamplePhoto } from '../scenes/preview/sampleChapter'
import type { AdminMedia } from './types'

const NONE: SamplePhoto[] = []

export const photoOf = (m: Pick<AdminMedia, 'width' | 'height' | 'lqip' | 'dominantColor' | 'takenAt'> & { mediaId: string }): SamplePhoto => ({
  mediaId: m.mediaId,
  width: m.width,
  height: m.height,
  lqip: m.lqip,
  dominantColor: m.dominantColor,
  takenAt: m.takenAt,
})

/** The newest library photos, for the sample chapter of the previews (admin API: only the admin ever reads them). */
export function useSamplePhotos(): SamplePhoto[] {
  const { data } = useListMediaQuery({ page: 0, size: SAMPLE_PHOTO_MAX })
  return useMemo(() => data?.items.map((m) => photoOf({ ...m, mediaId: m.id })) ?? NONE, [data])
}
