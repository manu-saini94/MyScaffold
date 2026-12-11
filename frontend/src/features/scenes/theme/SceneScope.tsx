import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import type { Mode } from '../../../themes/registry'
import { useThemeLayers } from '../../theme/useThemeLayers'
import { AmbientLayer } from '../ambient/AmbientLayer'
import { FrameLayer } from '../wallpapers/FrameLayer'
import { LiveWallpaper } from '../wallpapers/LiveWallpaper'
import { videoFalling } from '../wallpapers/videoFalling'
import { ambientColours } from './cssFromTheme'
import { SceneCursor } from './cursor/SceneCursor'
import { Overlays } from './overlays/Overlays'
import { sceneLook, SceneLookContext } from './sceneLook'
import type { ThemeDefinition } from './schema'
import { applyTheme, sceneImageSize } from './ThemeEngine'
import styles from './SceneScope.module.scss'

export const MORPH_MS = 1200

interface SceneScopeProps {
  theme: ThemeDefinition
  /** Pins the look to one side; default follows the global light/dark toggle (decision D7). */
  mode?: Mode
  /** How long a change of theme or mode morphs; reduced motion always applies at once. */
  morphMs?: number
  /** A live wallpaper holds one still frame (a preview waiting for a live slot, ChapterSample). */
  wallpaperStill?: boolean
  children: ReactNode
}

/**
 * A chapter's theme, LOCAL to its subtree: the `[data-theme-scope]` element carries every `--scene-*` token, and
 * the background, ambient, frame, overlays and cursor are layers inside it (pointer-events:none, behind or over the content).
 * The backdrop and the content are `data-part`s, the depth planes camera-parallax moves.
 * A new theme or mode morphs from the previous look on one timeline. Parts of the chapter that portal to <body> get the
 * same look through SceneLookContext (ScenePortal, the lightbox).
 */
export function SceneScope({ theme, mode, morphMs = MORPH_MS, wallpaperStill = false, children }: SceneScopeProps) {
  const ref = useRef<HTMLDivElement>(null)
  const site = useThemeLayers()
  const reduced = useReducedMotion()
  const shown = mode ?? site.mode
  const previous = useRef<{ theme: ThemeDefinition; mode: Mode } | null>(null)

  useLayoutEffect(() => {
    const scope = ref.current
    if (!scope) return
    const from = previous.current
    const changed = !!from && (from.theme !== theme || from.mode !== shown)
    const applied = applyTheme(scope, theme, shown, {
      from: from?.theme,
      fromMode: from?.mode,
      durationMs: changed && !reduced ? morphMs : 0,
      imageSize: sceneImageSize(),
    })
    previous.current = { theme, mode: shown }
    return applied.cancel
  }, [theme, shown, reduced, morphMs])

  const look = useMemo(() => sceneLook(theme, shown), [theme, shown])
  const colours = ambientColours(theme, shown)
  const { ambient, background, frame } = theme
  // a live wallpaper brings its own falling layer: the theme's ambient layer would be a second full-screen canvas
  const wallpaper = background.type === 'live' ? background.value[shown] : null
  return (
    <div ref={ref} data-theme-scope="" className={styles.scope}>
      <div className={styles.backdrop} data-part="backdrop" aria-hidden="true">
        <div className={styles.paint} />
        {wallpaper ? (
          <LiveWallpaper
            key={wallpaper}
            id={wallpaper}
            mode={shown}
            still={wallpaperStill}
            framed={!!frame}
            videoParticles={theme.videoParticles ? videoFalling(theme, shown) : null}
          />
        ) : (
          <AmbientLayer
            layer={ambient.layer}
            colours={colours}
            density={ambient.density}
            speed={ambient.speed}
            params={ambient.params ?? {}}
            motion={theme.motion}
          />
        )}
        <Overlays overlays={theme.overlays} layer="under" />
        {frame && <FrameLayer key={frame} id={frame} mode={shown} still={wallpaperStill} />}
      </div>
      <div className={styles.content} data-part="content">
        <SceneLookContext.Provider value={look}>{children}</SceneLookContext.Provider>
      </div>
      <Overlays overlays={theme.overlays} layer="over" />
      <SceneCursor kind={theme.cursor} scope={ref} colours={colours} />
    </div>
  )
}
