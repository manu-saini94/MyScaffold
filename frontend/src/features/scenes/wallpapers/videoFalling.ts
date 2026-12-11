import type { Mode } from '../../../themes/registry'
import { SCENE_AMBIENTS } from '../ambient/registry'
import { ambientColours } from '../theme/cssFromTheme'
import type { ThemeDefinition } from '../theme/schema'
import { WALLPAPERS, type Falling } from './catalog'

/** What falls over a video where there is no theme, or the theme's ambient layer is not particles. */
export const DEFAULT_VIDEO_FALLING: Falling = WALLPAPERS['rose-garden'].falling

/** The theme's own particles, in its colours and amount, to fall over a video. */
export function videoFalling(theme: ThemeDefinition, mode: Mode): Falling {
  const { layer, density, speed } = theme.ambient
  const entry = layer === 'none' ? null : SCENE_AMBIENTS[layer]
  if (entry?.kind !== 'particles') return DEFAULT_VIDEO_FALLING
  const colours = ambientColours(theme, mode)
  return { kind: entry.preset, density, speed, wind: 0, colour: { light: colours, dark: colours } }
}
