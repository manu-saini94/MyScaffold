/**
 * The particle presets behind the shared ParticleField: a painter and its designed density each. The Phase 1 journey
 * painters (stars, petals, fireflies, the merged sky) join here unchanged; the theme only adds its tune.
 */
import { fireflies, merged, petals, stars } from '../../worlds/ambient/draw'
import type { Sizing } from './canvasRun'
import { blossoms, bokeh, dust, embers, glassDrops, hearts, lanterns, rain, snow, twinkles } from './sprites'
import type { ScenePainterFactory } from './types'
import { bubbles, curledPetals, florets, jasmine, lotus, maple, marigold, motes, sakura, skyLanterns } from './wallpaperSprites'

export interface ParticlePreset {
  factory: ScenePainterFactory
  sizing: Sizing
}

const preset = (factory: ScenePainterFactory, perPx: number, min: number, max: number): ParticlePreset => ({
  factory,
  sizing: { perPx, min, max },
})

export const PARTICLE_PRESETS = {
  starfield: preset(stars, 9000, 40, 220),
  petals: preset(petals, 30000, 14, 48),
  fireflies: preset(fireflies, 30000, 12, 40),
  merged: preset(merged, 14000, 30, 150),
  blossoms: preset(blossoms, 26000, 14, 56),
  bokeh: preset(bokeh, 60000, 6, 22),
  snow: preset(snow, 9000, 40, 260),
  rain: preset(rain, 7000, 40, 240),
  dust: preset(dust, 12000, 20, 120),
  lanterns: preset(lanterns, 70000, 5, 20),
  embers: preset(embers, 22000, 12, 70),
  hearts: preset(hearts, 50000, 6, 26),
  twinkles: preset(twinkles, 12000, 30, 160),
  glassDrops: preset(glassDrops, 16000, 20, 110),
  // the live wallpapers' kinds (features/scenes/wallpapers)
  curledPetals: preset(curledPetals, 30000, 14, 52),
  sakura: preset(sakura, 26000, 14, 60),
  florets: preset(florets, 16000, 20, 110),
  marigold: preset(marigold, 26000, 14, 60),
  jasmine: preset(jasmine, 34000, 12, 44),
  maple: preset(maple, 40000, 10, 36),
  bubbles: preset(bubbles, 22000, 14, 70),
  motes: preset(motes, 20000, 16, 80),
  lotus: preset(lotus, 40000, 10, 36),
  skyLanterns: preset(skyLanterns, 60000, 6, 24),
} satisfies Record<string, ParticlePreset>

export type ParticlePresetId = keyof typeof PARTICLE_PRESETS
