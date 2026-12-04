import type { ComponentType } from 'react'
import { MIDNIGHT_TOKENS, SITE_TOKENS } from './siteTokens'
import type { TokenSet, WallpaperTokenSet } from './tokens'

export type Mode = 'light' | 'dark'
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

/** What a theme brings besides colour: its ambience. */
interface Ambience {
  label: string
  decoration: DecorationLoader | null
  particle: ParticleType
  /** Effect id per zone. Ids are names only until Phase G implements the effects. */
  clickEffects: Readonly<Record<ClickZone, string>>
  edgeRoses: boolean
}

/** The site theme (and the hidden midnight override): every token, in light and dark. */
export interface SiteThemeEntry extends Ambience {
  tokens: Readonly<Record<Mode, TokenSet>>
  fonts: ThemeFonts
}

/** A world theme is a wallpaper: background/ambience tokens only, in light and dark (themes/tokens.ts). */
export interface WorldThemeEntry extends Ambience {
  wallpaper: Readonly<Record<Mode, WallpaperTokenSet>>
}

// The owner's calligraphy: Great Vibes (self-hosted) on all text; Fraunces covers what it has no glyphs for.
const SCRIPT = "'Great Vibes', 'Fraunces', 'Iowan Old Style', Georgia, serif"
const DEFAULT_FONTS: ThemeFonts = { display: SCRIPT, quote: SCRIPT }

/** One map from four effect families: text zones share one, frame zones share one, controls share one. */
function clickMap(background: string, text: string, frame: string, control: string): Record<ClickZone, string> {
  return { background, hero: text, title: text, quote: text, card: frame, photo: frame, button: control, nav: control }
}

/** The one site theme: light and dark, switched by the header toggle. */
export const SITE_THEME: SiteThemeEntry = {
  label: 'Site',
  tokens: SITE_TOKENS,
  fonts: DEFAULT_FONTS,
  decoration: null,
  particle: 'hearts',
  clickEffects: clickMap('heart-burst', 'rose-bloom', 'heart-ring', 'heartbeat'),
  edgeRoses: true,
}

/** Konami egg: replaces the site tokens while on (<html data-midnight>). Not a viewer choice. */
export const MIDNIGHT_THEME: SiteThemeEntry = {
  label: 'Midnight',
  tokens: MIDNIGHT_TOKENS,
  fonts: DEFAULT_FONTS,
  decoration: null,
  particle: 'stars',
  clickEffects: clickMap('starburst', 'shooting-star', 'heart-ring', 'heartbeat'),
  edgeRoses: true,
}

/** The wallpaper part of a full token set (type-checked against WALLPAPER_TOKEN_NAMES: a missing name fails tsc). */
export function wallpaperOf(set: TokenSet): WallpaperTokenSet {
  const t = set.tokens
  return { tokens: { bg: t.bg, 'bg-2': t['bg-2'], 'bg-wash': t['bg-wash'], 'leaf-line': t['leaf-line'], 'decor-opacity': t['decor-opacity'] } }
}

// TODO Phase F: every world theme below borrows the site theme's wallpaper as a PLACEHOLDER so the registry type and
// its tests are complete. Phase F designs each theme's own light/dark wallpaper and decoration.
const PLACEHOLDER_WALLPAPER: Readonly<Record<Mode, WallpaperTokenSet>> = {
  light: wallpaperOf(SITE_TOKENS.light),
  dark: wallpaperOf(SITE_TOKENS.dark),
}

function world(label: string, particle: ParticleType, clickEffects: Record<ClickZone, string>, edgeRoses = true): WorldThemeEntry {
  return { label, wallpaper: PLACEHOLDER_WALLPAPER, decoration: null, particle, clickEffects, edgeRoses }
}

export const WORLD_THEMES: Readonly<Record<WorldThemeId, WorldThemeEntry>> = {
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

export function isMode(value: unknown): value is Mode {
  return value === 'light' || value === 'dark'
}

export function isWorldThemeId(value: unknown): value is WorldThemeId {
  return typeof value === 'string' && Object.hasOwn(WORLD_THEMES, value)
}
