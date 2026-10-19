import type { Mode, WorldThemeId } from '../../themes/registry'
import type { WallpaperTokens } from '../../themes/tokens'
import type { AmbientId } from './ambient/registry'
import type { TransitionId } from './transitions/types'

/**
 * Decorative accents local to one world's layer (ambient particles, the portal ring, card glow). Never text colours:
 * text and surfaces always come from the site theme. Written as `--journey-<name>` on the layer element.
 */
export interface WorldAccent {
  'journey-accent': string
  'journey-accent-2': string
  'journey-glow': string
}

export const WORLD_ACCENT_NAMES = ['journey-accent', 'journey-accent-2', 'journey-glow'] as const satisfies readonly (keyof WorldAccent)[]

export type WorldPalette = WallpaperTokens & WorldAccent

export interface JourneyWorld {
  id: string
  title: string
  subtitle?: string
  order: number
  /** Existing world slug: photos, captions, letters and music come from GET /api/worlds/{slug}. Absent for intro scenes. */
  source?: string
  /** Registry world theme the layer is scoped to (data-world-theme, ambience hooks). Its wallpaper is replaced by `palette`. */
  scope: WorldThemeId
  palette: Readonly<Record<Mode, WorldPalette>>
  ambient: AmbientId
  enterTransition: TransitionId
  /** Caption overrides by moment id. */
  captions?: Readonly<Record<string, string>>
  letter?: { title: string; body: string }
  /** Overrides the source world's music. */
  music?: string
}

// Every bg/bg-2 below carries the SITE text (light: navy, dark: ice) at WCAG AA; worlds.config.test.ts checks it.

const MANU: JourneyWorld = {
  id: 'manu',
  title: "Manu's World",
  subtitle: 'Midnight, mountains and a mind full of code',
  order: 1,
  scope: 'cosmos',
  palette: {
    light: {
      bg: '#eef1f8',
      'bg-2': '#dde4f2',
      'bg-wash':
        'radial-gradient(80% 60% at 50% -20%, rgba(54, 82, 160, 0.16), transparent 70%), linear-gradient(180deg, transparent 62%, rgba(30, 46, 96, 0.1) 100%)',
      'leaf-line': 'rgba(30, 58, 138, 0.35)',
      'decor-opacity': '0.4',
      'journey-accent': '#2b4c9b',
      'journey-accent-2': '#5d7fd6',
      'journey-glow': 'rgba(43, 76, 155, 0.45)',
    },
    dark: {
      bg: '#060a1c',
      'bg-2': '#0c1533',
      'bg-wash':
        'radial-gradient(90% 70% at 50% -25%, rgba(70, 110, 220, 0.28), transparent 70%), radial-gradient(60% 40% at 85% 110%, rgba(40, 200, 220, 0.12), transparent 70%)',
      'leaf-line': 'rgba(122, 162, 255, 0.35)',
      'decor-opacity': '0.5',
      'journey-accent': '#cfe0ff',
      'journey-accent-2': '#7aa2ff',
      'journey-glow': 'rgba(122, 162, 255, 0.6)',
    },
  },
  ambient: 'starfield',
  enterTransition: 'portal',
}

const ANVI: JourneyWorld = {
  id: 'anvi',
  title: "Anvi's World",
  subtitle: 'Petals, gold light and dreamy clouds',
  order: 2,
  scope: 'botanical',
  palette: {
    light: {
      bg: '#fdf2f1',
      'bg-2': '#f8e3df',
      'bg-wash':
        'radial-gradient(70% 55% at 15% 0%, rgba(255, 200, 120, 0.3), transparent 70%), radial-gradient(60% 50% at 95% 100%, rgba(236, 120, 150, 0.22), transparent 70%)',
      'leaf-line': 'rgba(176, 80, 100, 0.35)',
      'decor-opacity': '0.5',
      'journey-accent': '#d4577a',
      'journey-accent-2': '#c99a3a',
      'journey-glow': 'rgba(212, 87, 122, 0.45)',
    },
    dark: {
      bg: '#1d0b16',
      'bg-2': '#2a1020',
      'bg-wash':
        'radial-gradient(70% 55% at 15% 0%, rgba(255, 190, 110, 0.18), transparent 70%), radial-gradient(60% 50% at 95% 100%, rgba(255, 120, 160, 0.2), transparent 70%)',
      'leaf-line': 'rgba(255, 170, 190, 0.35)',
      'decor-opacity': '0.5',
      'journey-accent': '#ff9fba',
      'journey-accent-2': '#f2c879',
      'journey-glow': 'rgba(255, 159, 186, 0.55)',
    },
  },
  ambient: 'petals',
  enterTransition: 'portal',
}

const OURS: JourneyWorld = {
  id: 'ours',
  title: 'Our World',
  subtitle: 'Where the stars meet the petals',
  order: 3,
  scope: 'peacock',
  palette: {
    light: {
      bg: '#f6f1f8',
      'bg-2': '#e7e3f3',
      'bg-wash':
        'radial-gradient(70% 60% at 0% 0%, rgba(54, 82, 160, 0.14), transparent 70%), radial-gradient(70% 60% at 100% 100%, rgba(236, 120, 150, 0.2), transparent 70%)',
      'leaf-line': 'rgba(120, 70, 140, 0.35)',
      'decor-opacity': '0.5',
      'journey-accent': '#7a4fb0',
      'journey-accent-2': '#d4577a',
      'journey-glow': 'rgba(122, 79, 176, 0.45)',
    },
    dark: {
      bg: '#100b24',
      'bg-2': '#1b1236',
      'bg-wash':
        'radial-gradient(70% 60% at 0% 0%, rgba(70, 110, 220, 0.24), transparent 70%), radial-gradient(70% 60% at 100% 100%, rgba(255, 120, 160, 0.2), transparent 70%)',
      'leaf-line': 'rgba(200, 170, 255, 0.35)',
      'decor-opacity': '0.5',
      'journey-accent': '#e6d7ff',
      'journey-accent-2': '#ff9fba',
      'journey-glow': 'rgba(200, 170, 255, 0.55)',
    },
  },
  ambient: 'merged',
  enterTransition: 'portal',
}

/** Placeholder story chapter mapped to a seeded world (backend V4__content.sql). The owner renames and remaps. */
function chapter(
  id: string,
  title: string,
  order: number,
  source: string,
  ambient: AmbientId,
  light: Pick<WorldPalette, 'bg' | 'bg-2' | 'journey-accent'>,
  dark: Pick<WorldPalette, 'bg' | 'bg-2' | 'journey-accent'>,
): JourneyWorld {
  const tone = (p: typeof light, glowAlpha: string): WorldPalette => ({
    ...p,
    'bg-wash': `radial-gradient(80% 60% at 50% -10%, color-mix(in srgb, ${p['journey-accent']} 18%, transparent), transparent 70%)`,
    'leaf-line': `color-mix(in srgb, ${p['journey-accent']} 40%, transparent)`,
    'decor-opacity': '0.4',
    'journey-accent-2': `color-mix(in srgb, ${p['journey-accent']} 60%, ${p.bg})`,
    'journey-glow': `color-mix(in srgb, ${p['journey-accent']} ${glowAlpha}, transparent)`,
  })
  return {
    id,
    title,
    subtitle: 'A chapter of our story',
    order,
    source,
    scope: 'cosmos',
    palette: { light: tone(light, '45%'), dark: tone(dark, '55%') },
    ambient,
    enterTransition: 'color-morph',
  }
}

export const JOURNEY_WORLDS: readonly JourneyWorld[] = [
  MANU,
  ANVI,
  OURS,
  chapter('how-we-met', 'How we met', 4, 'where-it-all-began', 'fireflies',
    { bg: '#f9f5ec', 'bg-2': '#efe8d6', 'journey-accent': '#b07a1e' },
    { bg: '#0f0d08', 'bg-2': '#1a160c', 'journey-accent': '#f2c879' }),
  chapter('first-trip', 'First trip', 5, 'our-firsts', 'petals',
    { bg: '#eef6f4', 'bg-2': '#dcebe7', 'journey-accent': '#1f7f74' },
    { bg: '#06120f', 'bg-2': '#0b1d19', 'journey-accent': '#7fe0cf' }),
  chapter('the-proposal', 'The proposal', 6, 'the-question', 'starfield',
    { bg: '#f4f1fa', 'bg-2': '#e6e0f2', 'journey-accent': '#5a3fa0' },
    { bg: '#0b0920', 'bg-2': '#151033', 'journey-accent': '#cdb8ff' }),
  chapter('engagement', 'Engagement', 7, 'our-forever', 'merged',
    { bg: '#fbf1f3', 'bg-2': '#f2e0e5', 'journey-accent': '#b0183d' },
    { bg: '#170910', 'bg-2': '#24101a', 'journey-accent': '#ff8fa8' }),
].sort((a, b) => a.order - b.order)

export function worldById(id: string): JourneyWorld | undefined {
  return JOURNEY_WORLDS.find((w) => w.id === id)
}

/** The neighbour `step` places away (wraps around), for arrows and swipes. */
export function neighbourOf(id: string, step: 1 | -1, worlds: readonly JourneyWorld[] = JOURNEY_WORLDS): JourneyWorld {
  const i = Math.max(0, worlds.findIndex((w) => w.id === id))
  return worlds[(i + step + worlds.length) % worlds.length]!
}
