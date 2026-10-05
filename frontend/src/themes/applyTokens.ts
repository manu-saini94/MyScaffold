import type { ThemeFonts } from './registry'
import { TOKEN_NAMES, type TokenSet } from './tokens'

/**
 * The single writer of theme tokens: sets every vocabulary token, the two theme fonts and color-scheme as inline
 * custom properties on `el`. Used for <html> (site palette) and for ThemeScope elements (world themes).
 * CSSOM writes are not inline markup, so the strict CSP (style-src 'self') allows them.
 */
export function applyTokens(el: HTMLElement, set: TokenSet, fonts: ThemeFonts): void {
  const style = el.style
  for (const name of TOKEN_NAMES) style.setProperty(`--${name}`, set.tokens[name])
  style.setProperty('--font-display', fonts.display)
  style.setProperty('--font-quote', fonts.quote)
  style.colorScheme = set.scheme
}
