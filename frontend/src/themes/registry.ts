import type { ComponentType } from 'react'
import { PALETTE_TOKENS } from './palettes'
import type { TokenSet } from './tokens'

export type Mode = 'light' | 'dark'
/** Palettes the viewer can pick. */
export type PaletteId = 'royal' | 'love' | 'rose'
/** Every palette <html data-palette> can hold, including the hidden Konami egg. */
export type SitePaletteId = PaletteId | 'midnight'
export type WorldThemeId =
  | 'peacock'
  | 'cosmos'
  | 'philosophy'
  | 'abstract'
  | 'legends'
  | 'monsoon'
  | 'diwali'
  | 'botanical'
  | 'ocean'

/** Page regions marked with data-click-zone (item 12). */
export const CLICK_ZONES = ['background', 'hero', 'title', 'card', 'photo', 'button', 'quote', 'nav'] as const
export type ClickZone = (typeof CLICK_ZONES)[number]

/** Ambient particle kinds a theme may ask for (item 3). Phase G renders each; today see useParticleKind. */
export type ParticleType =
  | 'hearts'
  | 'petals'
  | 'feathers'
  | 'stars'
  | 'ink'
  | 'paint'
  | 'rain'
  | 'sparks'
  | 'leaves'
  | 'bubbles'

export interface ThemeFonts {
  /** font-family stack for headings (--font-display) */
  display: string
  /** font-family stack for quotes (--font-quote) */
  quote: string
}

/** Lazily loaded background decoration; null for none. */
export type DecorationLoader = () => Promise<{ default: ComponentType }>

export interface ThemeEntry {
  label: string
  tokens: Readonly<Record<Mode, TokenSet>>
  fonts: ThemeFonts
  decoration: DecorationLoader | null
  particle: ParticleType
  /** Effect id per zone. Ids are names only until Phase G implements the effects. */
  clickEffects: Readonly<Record<ClickZone, string>>
  edgeRoses: boolean
}

const SERIF = "'Fraunces', 'Iowan Old Style', Georgia, serif"
// Phase C replaces these with the chosen calligraphy pairing.
const DEFAULT_FONTS: ThemeFonts = { display: SERIF, quote: SERIF }

/** One map from four effect families: text zones share one, frame zones share one, controls share one. */
function clickMap(background: string, text: string, frame: string, control: string): Record<ClickZone, string> {
  return { background, hero: text, title: text, quote: text, card: frame, photo: frame, button: control, nav: control }
}

const HOME_CLICKS = clickMap('heart-burst', 'rose-bloom', 'heart-ring', 'heartbeat')

export const PALETTES: Readonly<Record<SitePaletteId, ThemeEntry>> = {
  royal: {
    label: 'Royal',
    tokens: PALETTE_TOKENS.royal,
    fonts: DEFAULT_FONTS,
    decoration: null,
    particle: 'hearts',
    clickEffects: HOME_CLICKS,
    edgeRoses: true,
  },
  love: {
    label: 'Love',
    tokens: PALETTE_TOKENS.love,
    fonts: DEFAULT_FONTS,
    decoration: null,
    particle: 'hearts',
    clickEffects: HOME_CLICKS,
    edgeRoses: true,
  },
  rose: {
    label: 'Rose',
    tokens: PALETTE_TOKENS.rose,
    fonts: DEFAULT_FONTS,
    decoration: null,
    particle: 'petals',
    clickEffects: HOME_CLICKS,
    edgeRoses: true,
  },
  midnight: {
    label: 'Midnight',
    tokens: PALETTE_TOKENS.midnight,
    fonts: DEFAULT_FONTS,
    decoration: null,
    particle: 'stars',
    clickEffects: clickMap('starburst', 'shooting-star', 'heart-ring', 'heartbeat'),
    edgeRoses: true,
  },
}

export const SELECTABLE_PALETTES: readonly PaletteId[] = ['royal', 'love', 'rose']
export const DEFAULT_PALETTE: PaletteId = 'royal'

// TODO Phase F: every world theme below borrows the royal token sets and the default fonts as PLACEHOLDERS so the
// registry type and its tests are complete. Phase F designs each theme's own light/dark tokens, fonts and decoration.
const PLACEHOLDER_TOKENS = PALETTE_TOKENS.royal

function world(label: string, particle: ParticleType, clickEffects: Record<ClickZone, string>, edgeRoses = true): ThemeEntry {
  return { label, tokens: PLACEHOLDER_TOKENS, fonts: DEFAULT_FONTS, decoration: null, particle, clickEffects, edgeRoses }
}

export const WORLD_THEMES: Readonly<Record<WorldThemeId, ThemeEntry>> = {
  peacock: world('Peacock', 'hearts', clickMap('feather-fan', 'gold-shimmer', 'feather-eye', 'iridescent-burst')),
  cosmos: world('Cosmos', 'stars', clickMap('starburst', 'shooting-star', 'orbit-rings', 'supernova'), false),
  philosophy: world('Philosophy', 'petals', clickMap('ink-drop', 'ink-motes', 'candle-halo', 'quill-flick')),
  abstract: world('Abstract Art', 'paint', clickMap('paint-splatter', 'brush-swipe', 'shape-scatter', 'blob-morph')),
  legends: world('Legends', 'sparks', clickMap('laurel-sparkle', 'quill-stroke', 'spotlight-sweep', 'coin-glint')),
  monsoon: world('Monsoon', 'rain', clickMap('raindrop-ripple', 'rain-streak', 'ripple-rings', 'droplet-splash')),
  diwali: world('Diwali', 'sparks', clickMap('diya-spark', 'marigold-shower', 'bokeh-glow', 'sparkler-burst')),
  botanical: world('Botanical Garden', 'leaves', clickMap('leaf-flutter', 'vine-curl', 'blossom-pop', 'seed-burst')),
  ocean: world('Ocean', 'bubbles', clickMap('water-splash', 'foam-line', 'sea-glass-ripple', 'bubble-burst')),
}

export function isPaletteId(value: unknown): value is PaletteId {
  return typeof value === 'string' && (SELECTABLE_PALETTES as readonly string[]).includes(value)
}

export function isMode(value: unknown): value is Mode {
  return value === 'light' || value === 'dark'
}

export function isWorldThemeId(value: unknown): value is WorldThemeId {
  return typeof value === 'string' && Object.hasOwn(WORLD_THEMES, value)
}
