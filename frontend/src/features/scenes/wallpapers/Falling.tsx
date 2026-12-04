import { useMemo } from 'react'
import type { Mode } from '../../../themes/registry'
import { lightEffects } from '../../worlds/transitions/play'
import type { Hold } from '../ambient/canvasRun'
import { ParticleField } from '../ambient/ParticleField'
import type { Falling as FallingSpec } from './catalog'
import styles from './Wallpaper.module.scss'

/** The falling layer's frame cap: particles drift slowly, so 30 frames a second look the same and cost half. */
export const FALLING_FPS = 30
/** Its pixel-ratio cap: soft petals and motes need no more, and every extra pixel is drawn each frame. */
export const FALLING_DPR = 1

interface FallingProps {
  spec: FallingSpec
  mode: Mode
  still: boolean
  hold: Hold
}

/**
 * A wallpaper's falling layer on the shared ParticleField engine, at most FALLING_FPS frames a second and a pixel
 * ratio of FALLING_DPR. Its budget (ambient/budget.ts) draws fewer particles under 640px. A light-effects device
 * (touch-first, 4 cores or fewer, data saver: play.ts lightEffects) draws none: the frame and the wash carry the
 * wallpaper there. The engine pauses in a hidden tab, while `hold` holds (a transition), and paints one still
 * frame under reduced motion or `still`.
 */
export function Falling({ spec, mode, still, hold }: FallingProps) {
  const light = useMemo(() => lightEffects(), [])
  const params = useMemo(() => ({ wind: spec.wind }), [spec.wind])
  if (light) return null
  return (
    <div className={styles.falling}>
      <ParticleField
        preset={spec.kind}
        colours={spec.colour[mode]}
        density={spec.density}
        speed={still ? 0 : spec.speed}
        params={params}
        motion="medium"
        fps={FALLING_FPS}
        dprCap={FALLING_DPR}
        hold={hold}
      />
    </div>
  )
}
