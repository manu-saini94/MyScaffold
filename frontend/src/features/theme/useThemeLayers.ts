import { useSyncExternalStore } from 'react'
import { getThemeLayers, subscribeThemeLayers, type ThemeLayers } from '../../themes/layers'

/** The site theme layers (palette, mode, midnight); re-renders on every change. */
export function useThemeLayers(): ThemeLayers {
  return useSyncExternalStore(subscribeThemeLayers, getThemeLayers, getThemeLayers)
}
