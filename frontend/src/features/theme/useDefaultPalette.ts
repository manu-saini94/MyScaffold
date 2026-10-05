import { useEffect } from 'react'
import { useGetExperienceQuery } from '../../services/experienceApi'
import { applyDefaultPalette } from '../../themes/layers'
import { isPaletteId, type PaletteId } from '../../themes/registry'

/** The server's default palette, or null for anything we do not ship. */
export function parseDefaultPalette(value: unknown): PaletteId | null {
  return isPaletteId(value) ? value : null
}

/** Applies experience.defaultPalette while the viewer has not picked a palette. Mode is never server-driven. */
export function useDefaultPalette(): void {
  const { data } = useGetExperienceQuery()
  const palette = parseDefaultPalette(data?.defaultPalette)
  useEffect(() => {
    if (palette) applyDefaultPalette(palette)
  }, [palette])
}
