import { activeSiteTheme } from '../../themes/layers'
import type { ParticleKind } from '../../types/world'
import { useThemeLayers } from './useThemeLayers'

/**
 * Particle props for the active site theme: the renderer kind and a tone key that changes with the colours.
 * The registry names the intended particle; until Phase G draws each type, 'petals' fall and every other type uses
 * the rising motes with hearts ('embers').
 */
export function useParticleKind(): { kind: ParticleKind; tone: string } {
  const layers = useThemeLayers()
  const entry = activeSiteTheme(layers)
  return { kind: entry.particle === 'petals' ? 'petals' : 'embers', tone: `${layers.midnight ? 'midnight' : 'site'}-${layers.mode}` }
}
