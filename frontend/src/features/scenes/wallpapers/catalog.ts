/**
 * The live wallpapers: a closed list, each drawn by the app itself from three parts (docs/wallpapers-plan.md):
 * - a base wash, light and dark: three colours that also count as background tones in the contrast check;
 * - a border frame on all four edges (SVG art, its own lazy chunk: registry.ts, art/<id>.tsx), drawn in the inks here;
 * - a falling layer on the shared ParticleField: a particle kind, its density, speed, colours and wind.
 * Pure data: every colour is a `#rrggbb` literal, so nothing here is free CSS text.
 */
import type { Mode } from '../../../themes/registry'
import type { SceneColours } from '../ambient/types'
import type { ParticlePresetId } from '../ambient/presets'

export const WALLPAPER_IDS = [
  'rose-garden',
  'blush-peony',
  'sakura-spring',
  'lavender-field',
  'golden-marigold',
  'jasmine-night',
  'autumn-maple',
  'winter-rose',
  'starry-vines',
  'lantern-festival',
  'ocean-bloom',
  'love-letters',
  'sunflower-meadow',
  'lotus-pond',
  'moonlit-lilies',
] as const

export type WallpaperId = (typeof WALLPAPER_IDS)[number]

/** The base wash: top, centre and bottom of the page. Text sits on these. */
export interface Wash {
  top: string
  centre: string
  bottom: string
}

/** The border art's inks: petals, their shade and outline, flower centres, leaves, stems, and highlights. */
export interface FrameInks {
  bloom: string
  bloom2: string
  line: string
  heart: string
  leaf: string
  stem: string
  glow: string
}

export interface Falling {
  kind: ParticlePresetId
  /** 0..1; 0.5 is the kind's designed amount (ambient/budget.ts). */
  density: number
  /** 0..3; 1 as designed. */
  speed: number
  /** -1..1: sideways drift. */
  wind: number
  colour: Readonly<Record<Mode, SceneColours>>
}

export interface Wallpaper {
  id: WallpaperId
  label: string
  wash: Readonly<Record<Mode, Wash>>
  frame: Readonly<Record<Mode, FrameInks>>
  falling: Falling
}

const fall = (accent: string, accent2: string, glow: string): SceneColours => ({ accent, accent2, glow })
const wash = (top: string, centre: string, bottom: string): Wash => ({ top, centre, bottom })
const inks = (bloom: string, bloom2: string, line: string, heart: string, leaf: string, stem: string, glow: string): FrameInks => ({
  bloom,
  bloom2,
  line,
  heart,
  leaf,
  stem,
  glow,
})

export const WALLPAPERS: Readonly<Record<WallpaperId, Wallpaper>> = {
  'rose-garden': {
    id: 'rose-garden',
    label: 'Rose garden',
    wash: { light: wash('#fbf2ee', '#fdf8f4', '#f7e8e5'), dark: wash('#1e0f16', '#170b12', '#220f19') },
    frame: {
      light: inks('#c8283c', '#e46a7c', '#8e1230', '#f2c14e', '#7aa267', '#4e7444', '#ffffff'),
      dark: inks('#d93a50', '#f07f90', '#ffb3bf', '#f2c14e', '#5f8f58', '#87b07a', '#ffd9df'),
    },
    falling: {
      kind: 'curledPetals',
      density: 0.5,
      speed: 1,
      wind: 0.12,
      colour: { light: fall('#d23a52', '#ee8496', '#ffd6dc'), dark: fall('#e8566c', '#ff9aab', '#ffc4cf') },
    },
  },
  'blush-peony': {
    id: 'blush-peony',
    label: 'Blush peony',
    wash: { light: wash('#fdf1f1', '#fef8f6', '#f8e5e9'), dark: wash('#221319', '#1a0f15', '#28161f') },
    frame: {
      light: inks('#ec93a8', '#f7c3cf', '#c45473', '#f4cf6a', '#8fb07f', '#61835a', '#fff4f6'),
      dark: inks('#ef8aa4', '#f9c0cf', '#ffd7e2', '#f6d27a', '#6f9466', '#93b886', '#ffe3ea'),
    },
    falling: {
      kind: 'curledPetals',
      density: 0.45,
      speed: 0.85,
      wind: 0.08,
      colour: { light: fall('#ef9bb0', '#f7c4d0', '#ffe0e8'), dark: fall('#f59fb4', '#ffc9d6', '#ffd8e2') },
    },
  },
  'sakura-spring': {
    id: 'sakura-spring',
    label: 'Sakura spring',
    wash: { light: wash('#f9f2f6', '#fdf9fb', '#f3e7ef'), dark: wash('#1b1220', '#150e19', '#21142a') },
    frame: {
      light: inks('#f4a6bc', '#fcd6e0', '#c9506e', '#d9466a', '#a3bf8f', '#6b4a4a', '#ffffff'),
      dark: inks('#f5adc2', '#ffd9e4', '#ff8fab', '#ff7a9a', '#7d9b72', '#b08c86', '#fff0f4'),
    },
    falling: {
      kind: 'sakura',
      density: 0.5,
      speed: 0.9,
      wind: 0.22,
      colour: { light: fall('#f29cb5', '#f9c6d4', '#ffe9ef'), dark: fall('#f8b7c9', '#ffdce6', '#ffe5ec') },
    },
  },
  'lavender-field': {
    id: 'lavender-field',
    label: 'Lavender field',
    wash: { light: wash('#f5f1fa', '#faf8fd', '#ece6f5'), dark: wash('#17132a', '#110e20', '#1c1732') },
    frame: {
      light: inks('#8b6cc4', '#b9a2e2', '#5d4596', '#f0d27a', '#9bb58e', '#6f8a64', '#ffffff'),
      dark: inks('#a888e0', '#cbb6f2', '#e3d6ff', '#f0d27a', '#7c9973', '#9fbb92', '#efe6ff'),
    },
    falling: {
      kind: 'florets',
      density: 0.5,
      speed: 0.8,
      wind: 0.3,
      colour: { light: fall('#9a7ccf', '#c3aee9', '#e6dcf7'), dark: fall('#b79cf0', '#d6c5ff', '#e8deff') },
    },
  },
  'golden-marigold': {
    id: 'golden-marigold',
    label: 'Golden marigold',
    wash: { light: wash('#fdf5e8', '#fffaf1', '#f9ebd6'), dark: wash('#22160b', '#1a1209', '#281a0c') },
    frame: {
      light: inks('#f0961e', '#f7c045', '#c2560f', '#a8420c', '#6f9a4a', '#b8402c', '#fff3c4'),
      dark: inks('#ffa630', '#ffd05a', '#ff7a2e', '#c2560f', '#6b9550', '#e0644a', '#ffe7a3'),
    },
    falling: {
      kind: 'marigold',
      density: 0.5,
      speed: 0.9,
      wind: -0.1,
      colour: { light: fall('#f39a1f', '#f6bf3c', '#ffe08a'), dark: fall('#ffab35', '#ffd361', '#ffe9a8') },
    },
  },
  'jasmine-night': {
    id: 'jasmine-night',
    label: 'Jasmine night',
    wash: { light: wash('#eef2ec', '#f5f8f3', '#e6ece4'), dark: wash('#0f1a17', '#0b1412', '#12201b') },
    frame: {
      light: inks('#ffffff', '#f3e9c9', '#56744f', '#e0b13e', '#7fa070', '#56744f', '#f6e7a8'),
      dark: inks('#fbf7ea', '#e9dfbf', '#c9d8c4', '#f2c14e', '#4f7a52', '#78a476', '#fff2b0'),
    },
    falling: {
      kind: 'jasmine',
      density: 0.45,
      speed: 0.7,
      wind: 0.05,
      colour: { light: fall('#fffef8', '#e3b53c', '#f3d77a'), dark: fall('#fffaf0', '#f6d36a', '#fff2a8') },
    },
  },
  'autumn-maple': {
    id: 'autumn-maple',
    label: 'Autumn maple',
    wash: { light: wash('#fbf2e9', '#fef8f2', '#f5e5d5'), dark: wash('#1f130c', '#180f0a', '#25160e') },
    frame: {
      light: inks('#d3541f', '#e98f2a', '#8f3a1c', '#b8321e', '#d9a73a', '#6e4a33', '#fff5e0'),
      dark: inks('#ec6a2e', '#f5a640', '#ffb08a', '#e0533a', '#d6b04a', '#a57b5c', '#ffd9a8'),
    },
    falling: {
      kind: 'maple',
      density: 0.45,
      speed: 0.9,
      wind: 0.25,
      colour: { light: fall('#d75a22', '#e9a032', '#c43a24'), dark: fall('#f0723a', '#f7b04a', '#e0533a') },
    },
  },
  'winter-rose': {
    id: 'winter-rose',
    label: 'Winter rose',
    wash: { light: wash('#f1f5f9', '#f8fbfd', '#e7eef5'), dark: wash('#0f1622', '#0b111b', '#131c2a') },
    frame: {
      light: inks('#b8384e', '#d9788a', '#7e1d34', '#f0c95a', '#7a9c92', '#4f7068', '#ffffff'),
      dark: inks('#d4566c', '#eb94a5', '#ffc2cf', '#f0c95a', '#7da396', '#a6c4bb', '#eaf6ff'),
    },
    falling: {
      kind: 'snow',
      density: 0.45,
      speed: 0.8,
      wind: 0.1,
      colour: { light: fall('#a9bdd3', '#cfdcea', '#ffffff'), dark: fall('#ffffff', '#dfeefe', '#ffffff') },
    },
  },
  'starry-vines': {
    id: 'starry-vines',
    label: 'Starry vines',
    wash: { light: wash('#f0f2f6', '#f7f8fb', '#e6e9f0'), dark: wash('#0c1020', '#080b18', '#10152f') },
    frame: {
      light: inks('#c8a24a', '#e6cf8a', '#8a6a1f', '#f5e3a0', '#3f6b55', '#2e4f40', '#f5e3a0'),
      dark: inks('#f0d68a', '#fff1c2', '#ffe39a', '#fff4c8', '#3f6e58', '#5f8f76', '#fff4c8'),
    },
    falling: {
      kind: 'twinkles',
      density: 0.45,
      speed: 1,
      wind: 0,
      colour: { light: fall('#b98d24', '#d9b85a', '#f0d68a'), dark: fall('#fff4cf', '#f0d68a', '#ffe9a0') },
    },
  },
  'lantern-festival': {
    id: 'lantern-festival',
    label: 'Lantern festival',
    wash: { light: wash('#fdf2e9', '#fff8f1', '#f8e7dc'), dark: wash('#1a0e14', '#140a10', '#200f18') },
    frame: {
      light: inks('#d9362b', '#f08a3c', '#8f1d18', '#ffd27a', '#c98a2f', '#6b3a2a', '#ffd27a'),
      dark: inks('#ef4a36', '#ff9f4a', '#ffb07a', '#ffd27a', '#e0a040', '#b07a52', '#ffc864'),
    },
    falling: {
      kind: 'skyLanterns',
      density: 0.5,
      speed: 0.8,
      wind: 0.08,
      colour: { light: fall('#f6b04a', '#d9362b', '#fff0b8'), dark: fall('#ffb54c', '#ef4a36', '#fff0b8') },
    },
  },
  'ocean-bloom': {
    id: 'ocean-bloom',
    label: 'Ocean bloom',
    wash: { light: wash('#edf6f7', '#f5fafb', '#e1eff0'), dark: wash('#0a1a20', '#07141a', '#0c2027') },
    frame: {
      light: inks('#ef7d6a', '#f6b29a', '#c4513f', '#f3d9c4', '#4f9a8e', '#2f6f67', '#ffffff'),
      dark: inks('#ff8f7a', '#ffc2ab', '#ffd9c9', '#ffe6d6', '#3f8f84', '#6fb8ad', '#d8f6ff'),
    },
    falling: {
      kind: 'bubbles',
      density: 0.45,
      speed: 0.8,
      wind: 0.05,
      colour: { light: fall('#4f9fb2', '#8ccbd6', '#ffffff'), dark: fall('#8fd6e6', '#c2ecf4', '#e6fbff') },
    },
  },
  'love-letters': {
    id: 'love-letters',
    label: 'Love letters',
    wash: { light: wash('#fbf3ed', '#fefaf6', '#f6e8e0'), dark: wash('#1f1218', '#180d13', '#25151f') },
    frame: {
      light: inks('#c9445c', '#e98a9c', '#8a5a4a', '#9b1c32', '#f6e8d6', '#b98a6e', '#ffffff'),
      dark: inks('#e65a74', '#f59bad', '#8a5a4a', '#c8283f', '#ead8c2', '#c79b88', '#ffe1e8'),
    },
    falling: {
      kind: 'hearts',
      density: 0.4,
      speed: 0.8,
      wind: 0.05,
      colour: { light: fall('#d64b63', '#ee8fa0', '#ffd0da'), dark: fall('#f0657e', '#ffa3b5', '#ffd0da') },
    },
  },
  'sunflower-meadow': {
    id: 'sunflower-meadow',
    label: 'Sunflower meadow',
    wash: { light: wash('#fdf7e7', '#fffcf1', '#f7eed2'), dark: wash('#1c170a', '#151107', '#211b0b') },
    frame: {
      light: inks('#f2b81f', '#f8d55a', '#b9811a', '#6b3f1a', '#6f9a3e', '#4f7a2e', '#fff7d0'),
      dark: inks('#ffc933', '#ffe07a', '#ffd34d', '#8a5a2a', '#6f9a46', '#8fbb62', '#fff0b0'),
    },
    falling: {
      kind: 'motes',
      density: 0.5,
      speed: 0.7,
      wind: 0.15,
      colour: { light: fall('#e2a514', '#f0c84a', '#fff1b3'), dark: fall('#ffd34d', '#ffe38a', '#fff3c2') },
    },
  },
  'lotus-pond': {
    id: 'lotus-pond',
    label: 'Lotus pond',
    wash: { light: wash('#eff6f1', '#f7fbf8', '#e3eee7'), dark: wash('#0c1a16', '#081411', '#0f201a') },
    frame: {
      light: inks('#f19ab5', '#f9c8d8', '#c9587e', '#e2b23a', '#6aa37c', '#3e7354', '#ffffff'),
      dark: inks('#f6a6c0', '#ffd1df', '#ffb3c9', '#f6c75a', '#4c8a62', '#79b18c', '#e0fff0'),
    },
    falling: {
      kind: 'lotus',
      density: 0.45,
      speed: 0.7,
      wind: 0.06,
      colour: { light: fall('#e88aa8', '#6fb08f', '#d8f0e4'), dark: fall('#f8b0c8', '#8fd2b0', '#d0f5e2') },
    },
  },
  'moonlit-lilies': {
    id: 'moonlit-lilies',
    label: 'Moonlit lilies',
    wash: { light: wash('#f0f1f7', '#f8f9fc', '#e6e8f2'), dark: wash('#0d1020', '#090c18', '#12152b') },
    frame: {
      light: inks('#ffffff', '#d7ddf2', '#69739f', '#d9a441', '#7e9c8a', '#5a7766', '#c9d2f0'),
      dark: inks('#f4f5ff', '#cfd5f0', '#aab3e0', '#f0c75a', '#4f6f60', '#7f9f8e', '#dfe6ff'),
    },
    falling: {
      kind: 'motes',
      density: 0.45,
      speed: 0.6,
      wind: -0.05,
      colour: { light: fall('#8d99cc', '#c3b37a', '#dfe4f7'), dark: fall('#e9ecff', '#fff4c8', '#cfd8ff') },
    },
  },
}

export function isWallpaperId(value: unknown): value is WallpaperId {
  return typeof value === 'string' && (WALLPAPER_IDS as readonly string[]).includes(value)
}

/**
 * The colours a contrast check must count as background tones for `id` in `mode`: the wash's stops, each once. The
 * border art hugs the edges, so text never sits on it. A fresh array per call.
 */
export function wallpaperTones(id: WallpaperId, mode: Mode): string[] {
  const { top, centre, bottom } = WALLPAPERS[id].wash[mode]
  return [...new Set([top, centre, bottom])]
}

/** A chapter's way of taking its theme's frame off. Saying nothing keeps the theme's. */
export const NO_FRAME = 'none'
export type FrameChoice = WallpaperId | typeof NO_FRAME
