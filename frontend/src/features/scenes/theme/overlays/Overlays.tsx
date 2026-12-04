import type { CSSProperties } from 'react'
import type { OVERLAY_FX, ThemeDefinition } from '../schema'
import styles from './Overlays.module.scss'

type Fx = (typeof OVERLAY_FX)[number]
type Overlay = ThemeDefinition['overlays'][number]

/**
 * Where each effect sits. `under` effects paint between the ambient and the chapter (a blur or a glow over the text
 * would cost legibility); `over` effects are film-like textures on top of everything inside the scope.
 */
const PLACEMENT: Readonly<Record<Fx, 'under' | 'over'>> = {
  bokeh: 'under',
  blur: 'under',
  bloom: 'under',
  grain: 'over',
  lightLeak: 'over',
  vignette: 'over',
  scanlines: 'over',
}

/** The theme's overlays for one placement, in the theme's order. */
export function overlaysAt(overlays: readonly Overlay[], layer: 'under' | 'over'): Overlay[] {
  return overlays.filter((o) => PLACEMENT[o.fx] === layer)
}

interface OverlaysProps {
  overlays: readonly Overlay[]
  layer: 'under' | 'over'
}

/** pointer-events:none CSS layers; each reads its strength from `--fx-i` (the theme's 0..1 intensity). */
export function Overlays({ overlays, layer }: OverlaysProps) {
  const shown = overlaysAt(overlays, layer)
  if (shown.length === 0) return null
  return (
    <div className={styles.overlays} data-layer={layer} aria-hidden="true">
      {shown.map((o) => (
        <span key={o.fx} className={styles[o.fx]} data-fx={o.fx} style={{ '--fx-i': o.intensity } as CSSProperties} />
      ))}
    </div>
  )
}
