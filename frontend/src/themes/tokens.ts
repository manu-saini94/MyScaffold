/**
 * The ONE theme token vocabulary. The site theme (and the hidden midnight set) defines every name below, for light AND
 * dark (themes/registry.test.ts fails otherwise). World themes are wallpapers: they may set only WALLPAPER_TOKEN_NAMES.
 * Components read them as `var(--<name>)`; intent per token is in docs/theme-tokens.md. Spacing, motion, radius,
 * layers and the body font are theme-independent (styles/_tokens.scss).
 */
export const TOKEN_NAMES = [
  // surfaces
  'bg',
  'bg-2',
  'bg-wash',
  'surface',
  'surface-glass',
  // text
  'text',
  'text-muted',
  'text-on-accent',
  // accents
  'accent',
  'accent-2',
  'accent-3',
  'gold',
  'gold-1',
  'gold-2',
  'gold-3',
  'gold-4',
  'gold-glow',
  'gold-gradient',
  'display-gradient',
  'romance-1',
  'romance-2',
  // lines, depth, light
  'line',
  'line-strong',
  'shadow',
  'shadow-lift',
  'glow',
  'focus',
  'overlay',
  'scrim',
  'scrim-strong',
  // paper (postcards, polaroids, letters)
  'paper',
  'paper-ink',
  'paper-line',
  'paper-ink-muted',
  'paper-shade',
  'tape',
  // night (constellation, story backdrops)
  'night',
  'night-2',
  'night-ink',
  'night-gold',
  // status
  'danger',
  'success',
  // decoration
  'leaf-line',
  'decor-opacity',
] as const

export type TokenName = (typeof TOKEN_NAMES)[number]

/** A complete token set: every vocabulary name plus the browser colour scheme it is designed for. */
export interface TokenSet {
  scheme: 'light' | 'dark'
  tokens: Readonly<Record<TokenName, string>>
}

/**
 * The only tokens a world theme (a wallpaper) may set: the page background, its atmosphere and the purely decorative
 * line-art. Text, surfaces, accents, gold, paper, lines, focus and the rest always come from the site theme.
 */
export const WALLPAPER_TOKEN_NAMES = ['bg', 'bg-2', 'bg-wash', 'leaf-line', 'decor-opacity'] as const satisfies readonly TokenName[]

export type WallpaperTokenName = (typeof WALLPAPER_TOKEN_NAMES)[number]

/**
 * A world theme's tokens for one mode: every wallpaper name, and every other vocabulary name typed `never`, so a set
 * that carries `text`, `accent`, `surface`... does not compile (object literal or not).
 */
export type WallpaperTokens = Readonly<Record<WallpaperTokenName, string>> & {
  readonly [K in Exclude<TokenName, WallpaperTokenName>]?: never
}

export interface WallpaperTokenSet {
  tokens: WallpaperTokens
}

/** Token pairs that carry text; each must pass WCAG AA (4.5:1). Checked per set by themes/contrast.test.ts. */
export const TEXT_PAIRS: readonly (readonly [fg: TokenName, bg: TokenName])[] = [
  ['text', 'bg'],
  ['text', 'bg-2'],
  ['text', 'surface'],
  ['text-muted', 'bg'],
  ['text-muted', 'surface'],
  ['text-on-accent', 'accent'],
  ['paper-ink', 'paper'],
  ['night-ink', 'night'],
]
