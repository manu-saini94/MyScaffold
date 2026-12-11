import { useReducedMotion } from '../../../hooks/useReducedMotion'
import type { Mode } from '../../../themes/registry'
import { useSceneLayer } from '../sceneLayer'
import type { Falling as FallingSpec } from './catalog'
import { Falling } from './Falling'
import { useWallpaperHold } from './useWallpaperHold'
import styles from './Wallpaper.module.scss'

interface VideoParticlesProps {
  spec: FallingSpec
  mode: Mode
  /** A preview waiting for a live slot: nothing is drawn. */
  still: boolean
}

/**
 * Particles over an uploaded video, when the theme or the chapter asks for them: a drawn wallpaper's falling layer on
 * its own see-through plane, under its rules (faint across the content, none on a light-effects device, held during a
 * transition). Reduced motion draws none: a still scatter over a poster would be noise.
 */
export default function VideoParticles({ spec, mode, still }: VideoParticlesProps) {
  const reduced = useReducedMotion()
  const { paused } = useSceneLayer()
  const { hold } = useWallpaperHold(paused)
  if (reduced || still) return null
  return (
    <div className={`${styles.root} ${styles.frameRoot}`} aria-hidden="true" data-video-particles="">
      <Falling spec={spec} mode={mode} still={false} hold={hold} />
    </div>
  )
}
