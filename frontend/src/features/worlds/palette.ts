import { applyWallpaper } from '../../themes/applyTokens'
import { WORLD_ACCENT_NAMES, type WorldPalette } from './worlds.config'

/**
 * Writes one world's palette on its layer: the wallpaper tokens through the site's allowlist writer (so text, surfaces
 * and accents can never be set from here) plus the three local `--journey-*` decoration accents.
 */
export function applyWorldPalette(el: HTMLElement, palette: WorldPalette): void {
  applyWallpaper(el, { tokens: palette })
  for (const name of WORLD_ACCENT_NAMES) el.style.setProperty(`--${name}`, palette[name])
}
