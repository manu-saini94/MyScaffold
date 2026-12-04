import { useId, useRef } from 'react'
import type { Mode } from '../../../themes/registry'
import { SceneLayerContext } from '../sceneLayer'
import { ChapterSample, type PreviewScene } from './ChapterSample'
import { useLiveSlot, useNearScreen, type SlotPool } from './liveSlots'
import type { SamplePhoto } from './sampleChapter'
import styles from './Preview.module.scss'

interface LiveThumbProps {
  scene: PreviewScene
  photos: readonly SamplePhoto[]
  /** One miniature per mode, side by side (a theme card: light and dark); default one in the site's mode. */
  modes?: readonly Mode[]
  withLayout?: boolean
  /** Tests pass their own; the admin grids share one (LIVE_THUMB_CAP). */
  pool?: SlotPool
}

const SITE_MODE: readonly (Mode | undefined)[] = [undefined]

/** One miniature's frame, always sized (4:3); the sample inside it only while `built`. */
function Mini({ scene, photos, mode, withLayout, animated, built }: { scene: PreviewScene; photos: readonly SamplePhoto[]; mode?: Mode; withLayout: boolean; animated: boolean; built: boolean }) {
  const headingId = `thumb-title-${useId()}`
  return (
    <div className={styles.thumb}>
      {built && (
        <div className={styles.thumbInner}>
          <SceneLayerContext.Provider value={{ headingId, paused: true }}>
            <ChapterSample scene={scene} photos={photos} mode={mode} withLayout={withLayout} still animated={animated} />
          </SceneLayerContext.Provider>
        </div>
      )}
    </div>
  )
}

/**
 * A card's miniature: the sample chapter, scaled down, decorative (inert and hidden from assistive tech: the card names
 * what it shows). The text, cards and colours always show in the theme's scope; only the moving layers (ambient,
 * overlays) wait for a slot. A card asks for ONE slot for all its modes while it is on screen and gives it back when
 * it leaves (liveSlots.ts), so off-screen cards stop and a long grid never animates more than a few at once. A card
 * more than a screen away builds no sample at all, only its sized frames (useNearScreen), so a long grid stays light.
 */
export function LiveThumb({ scene, photos, modes, withLayout = false, pool }: LiveThumbProps) {
  const ref = useRef<HTMLDivElement>(null)
  const near = useNearScreen(ref)
  const live = useLiveSlot(ref, pool)
  const shown = modes ?? SITE_MODE
  return (
    <div
      ref={ref}
      className={`${styles.thumbs} ${styles.site}`}
      aria-hidden="true"
      inert
      data-live={live ? '' : undefined}
    >
      {shown.map((mode, i) => (
        <Mini key={mode ?? i} scene={scene} photos={photos} mode={mode} withLayout={withLayout} animated={live} built={near || live} />
      ))}
    </div>
  )
}
