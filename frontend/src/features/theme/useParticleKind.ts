import { PALETTES } from '../../themes/registry'
import { effectivePalette } from '../../themes/layers'
import type { ParticleKind } from '../../types/world'
import { useThemeLayers } from './useThemeLayers'

/**
 * Particle props for the active site palette: the renderer kind and a tone key that changes with the colours.
 * The registry names the intended particle; until Phase G draws each type, 'petals' fall and every other type uses
 * the rising motes with hearts ('embers').
 */
export function useParticleKind(): { kind: ParticleKind; tone: string } {
  const layers = useThemeLayers()
  const palette = effectivePalette(layers)
  return { kind: PALETTES[palette].particle === 'petals' ? 'petals' : 'embers', tone: `${palette}-${layers.mode}` }
}
