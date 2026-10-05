/**
 * The ONE theme token vocabulary. Every palette and world theme defines every name below, for light AND dark
 * (themes/registry.test.ts fails otherwise). Components read them as `var(--<name>)`; intent per token is in
 * docs/theme-tokens.md. Spacing, motion, radius, layers and the body font are theme-independent (styles/_tokens.scss).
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
