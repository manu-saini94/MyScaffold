/**
 * The ring around a home orb, styled by the theme inside that world: palette colours per light/dark mode and a motif
 * from its ambient effect or cursor. A small tolerant reader of the few fields it needs: the launcher is in the initial
 * bundle, so no zod or ThemeEngine here. Anything missing or odd falls back (theme accent, then the site tokens).
 */
import type { Mode } from '../../themes/registry'

export type Motif =
  | 'petal' | 'blossom' | 'heart' | 'sparkle' | 'snow' | 'leaf' | 'lantern' | 'firefly' | 'rain' | 'ember'
  | 'bubble' | 'wave' | 'cloud' | 'planet' | 'aurora' | 'rune' | 'moon' | 'dot'

export interface RingColours {
  /** Theme accent. */
  a?: string
  /** Second accent. */
  b?: string
  /** Fill of the motifs (the ambient layer's colour). */
  motif?: string
  glow?: string
}

export interface OrbRing {
  motif: Motif
  /** A second, smaller motif from a trail cursor, when it differs from the main one. */
  companion: Motif | null
  /** Null: the site tokens apply. */
  light: RingColours | null
  dark: RingColours | null
}

/** Mirrors COLOR in features/scenes/schemaShared (a test keeps them equal): nothing else ever reaches CSS. */
const BYTE = '(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])'
const ALPHA = '(?:0|1|0?\\.[0-9]{1,3}|1\\.0{1,3})'
export const ORB_COLOUR = new RegExp(
  `^(?:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|rgba?\\( *${BYTE} *, *${BYTE} *, *${BYTE} *(?:, *${ALPHA} *)?\\))$`,
)

const AMBIENT_MOTIFS: Record<string, Motif> = {
  petals: 'petal',
  blossoms: 'blossom',
  hearts: 'heart',
  starfield: 'sparkle',
  snow: 'snow',
  isles: 'leaf',
  lanterns: 'lantern',
  fireflies: 'firefly',
  rain: 'rain',
  'glass-rain': 'rain',
  embers: 'ember',
  bokeh: 'bubble',
  waves: 'wave',
  clouds: 'cloud',
  nebula: 'planet',
  aurora: 'aurora',
  'rune-ring': 'rune',
  merged: 'moon',
}

const CURSOR_MOTIFS: Record<string, Motif> = {
  'trail-hearts': 'heart',
  'trail-sparkles': 'sparkle',
}

type Fields = Record<string, unknown>

function fields(value: unknown): Fields {
  return typeof value === 'object' && value !== null ? (value as Fields) : {}
}

function colour(value: unknown): string | undefined {
  return typeof value === 'string' && ORB_COLOUR.test(value) ? value : undefined
}

function lookup(table: Record<string, Motif>, key: unknown): Motif | null {
  return typeof key === 'string' && Object.hasOwn(table, key) ? table[key]! : null
}

function modeColours(definition: Fields, mode: Mode, accent: string | undefined): RingColours | null {
  const palette = fields(fields(definition.palette)[mode])
  const ambient = colour(fields(fields(definition.ambient).color)[mode])
  const a = colour(palette.accent) ?? accent
  const glow = colour(palette.glow) ?? accent
  const found: RingColours = {
    a,
    b: colour(palette.accent2) ?? (accent && `color-mix(in srgb, ${accent} 55%, var(--gold-2))`),
    motif: ambient ?? glow,
    glow,
  }
  const set = Object.entries(found).filter(([, value]) => value)
  return set.length ? (Object.fromEntries(set) as RingColours) : null
}

/** Pure. `sceneTheme` is the home card's theme as sent (`{definition}`, with id and name when open). */
export function readOrbRing(sceneTheme: unknown, themeAccent: string | null | undefined): OrbRing {
  const definition = fields(fields(sceneTheme).definition)
  const accent = colour(themeAccent)
  const fromCursor = lookup(CURSOR_MOTIFS, definition.cursor)
  const motif = lookup(AMBIENT_MOTIFS, fields(definition.ambient).layer) ?? fromCursor ?? 'dot'
  return {
    motif,
    companion: fromCursor === motif ? null : fromCursor,
    light: modeColours(definition, 'light', accent),
    dark: modeColours(definition, 'dark', accent),
  }
}

/** The custom properties for one mode (set through `style`: the CSP forbids injected style tags). */
export function ringStyle(ring: OrbRing | undefined, mode: Mode): Record<string, string> {
  return Object.fromEntries(Object.entries(ring?.[mode] ?? {}).map(([name, value]) => [`--ring-${name}`, value as string]))
}

// Geometry, in px outside the disc. Two orbs can be as close as the scatter gap (14px), so each gets half of it.
export const RING_REACH = 7
/** Half the box a motif takes at full size: its shape (radius 5) times MOTIF_SCALE. */
export const MOTIF_REACH = 6
export const MOTIF_SCALE = MOTIF_REACH / 5
const RING_OFFSET = 4.5
const MOTIF_OFFSET = 1
const ARC_WIDTH = 3.5

export function ringGeometry(size: number) {
  const box = size + RING_REACH * 2
  const disc = size / 2
  const ringRadius = disc + RING_OFFSET
  return {
    box,
    centre: box / 2,
    ringRadius,
    motifRadius: disc + MOTIF_OFFSET,
    arcWidth: ARC_WIDTH,
    /** How many times a dash pattern of `length` px goes round the ring, whole, so the rim has no seam. */
    repeats: (length: number) => Math.max(1, Math.round((2 * Math.PI * ringRadius) / length)),
  }
}
