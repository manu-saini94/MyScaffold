import type { ThemeFonts } from './registry'
import { TOKEN_NAMES, WALLPAPER_TOKEN_NAMES, type TokenSet, type WallpaperTokenSet } from './tokens'

/**
 * The writer of the site theme: sets every vocabulary token, the two theme fonts and color-scheme as inline custom
 * properties on <html>. CSSOM writes are not inline markup, so the strict CSP (style-src 'self') allows them.
 */
export function applyTokens(el: HTMLElement, set: TokenSet, fonts: ThemeFonts): void {
  const style = el.style
  for (const name of TOKEN_NAMES) style.setProperty(`--${name}`, set.tokens[name])
  style.setProperty('--font-display', fonts.display)
  style.setProperty('--font-quote', fonts.quote)
  style.colorScheme = set.scheme
}

/**
 * The writer of a world theme (ThemeScope): sets ONLY the wallpaper tokens on `el`. It walks the allowlist, never the
 * set's own keys, so a set that smuggles in `text` or `accent` at runtime still cannot change them.
 */
export function applyWallpaper(el: HTMLElement, set: WallpaperTokenSet): void {
  for (const name of WALLPAPER_TOKEN_NAMES) el.style.setProperty(`--${name}`, set.tokens[name])
}

/** Removes the wallpaper tokens from `el`: the subtree shows the site background again. */
export function clearWallpaper(el: HTMLElement): void {
  for (const name of WALLPAPER_TOKEN_NAMES) el.style.removeProperty(`--${name}`)
}
