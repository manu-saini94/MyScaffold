import type { MediaRef } from '../../../../types/api'
import type { LayoutParams } from '../schema'
import { layoutAttrs } from './layoutKit'

/** Width over height; 1 when the size is unknown (the photo is then contained in a square). */
export function aspectOf({ width, height }: Pick<MediaRef, 'width' | 'height'>): number {
  return width && height && width > 0 && height > 0 ? width / height : 1
}

/** layoutAttrs for the layouts that show every photo whole: a zoom inside the frame would cut its edges, so it lifts. */
export function uncroppedAttrs(params: LayoutParams): ReturnType<typeof layoutAttrs> {
  return layoutAttrs(params.hoverEffect === 'zoom' ? { ...params, hoverEffect: 'lift' } : params)
}
