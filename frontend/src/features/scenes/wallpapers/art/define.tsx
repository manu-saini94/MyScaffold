import type { ComponentType } from 'react'
import type { Mode } from '../../../../themes/registry'
import type { Hold } from '../../ambient/canvasRun'
import { WALLPAPERS, type WallpaperId } from '../catalog'
import { Falling } from '../Falling'
import { Frame, type FramePieces } from '../Frame'

export interface WallpaperArtProps {
  mode: Mode
  /** One still frame of the falling layer (reduced motion, a waiting preview). */
  still: boolean
  /** Holds the falling layer during a transition. */
  hold: Hold
  /** Draws one part alone: the border (a chapter's frame), or the falling layer (under a chosen frame). */
  only?: 'frame' | 'falling'
}

/** A wallpaper's lazy chunk: its border frame and its falling layer (the wash is painted by LiveWallpaper). */
export function defineWallpaper(id: WallpaperId, pieces: FramePieces): ComponentType<WallpaperArtProps> {
  const { falling, frame } = WALLPAPERS[id]
  function WallpaperArt({ mode, still, hold, only }: WallpaperArtProps) {
    return (
      <>
        {only !== 'falling' && <Frame pieces={pieces} inks={frame[mode]} />}
        {only !== 'frame' && <Falling spec={falling} mode={mode} still={still} hold={hold} />}
      </>
    )
  }
  WallpaperArt.displayName = `Wallpaper(${id})`
  return WallpaperArt
}
