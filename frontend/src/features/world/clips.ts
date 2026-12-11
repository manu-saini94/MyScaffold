import { clipMediaId } from '../../services/media'
import type { ClipRef, Moment } from '../../types/api'

/** A video chapter's videos in the shape the layouts draw: each poster stands where a photo would. */
export function clipMoments(clips: readonly ClipRef[]): Moment[] {
  return clips.map((clip, index) => ({
    id: clip.id,
    sortOrder: index,
    caption: clip.caption,
    note: null,
    happenedOn: null,
    place: null,
    favourite: false,
    media: {
      mediaId: clipMediaId(clip.id),
      width: clip.width,
      height: clip.height,
      lqip: null,
      dominantColor: null,
      mimeType: 'video/mp4',
      takenAt: null,
    },
  }))
}
