import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LAYOUT_KINDS, LAYOUT_PARAM_CHOICES } from './layouts/schema'
import {
  BACKGROUND_TYPES,
  CURSOR_IDS,
  EASING_IDS,
  FONT_IDS,
  GRADIENT_KINDS,
  MOTION_LEVELS,
  OVERLAY_FX,
  SCENE_AMBIENT_IDS,
  SCENE_TRANSITION_IDS,
} from './theme/schema'
import { WALLPAPER_IDS, wallpaperTones } from './wallpapers/catalog'

// backend/src/test/resources/scene-vocabulary.json is pinned to the Java enums by SceneVocabularyParityTest; this pins
// the same file to the zod enums, so a closed list cannot change on one side only.
const FILE = new URL('../../../../backend/src/test/resources/scene-vocabulary.json', import.meta.url)
const vocabulary = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, unknown>

describe('scene vocabulary parity with the server', () => {
  it.each([
    ['ambientLayers', SCENE_AMBIENT_IDS],
    ['overlayFx', OVERLAY_FX],
    ['cursors', CURSOR_IDS],
    ['fonts', FONT_IDS],
    ['transitions', SCENE_TRANSITION_IDS],
    ['easings', EASING_IDS],
    ['motionLevels', MOTION_LEVELS],
    ['backgroundTypes', BACKGROUND_TYPES],
    ['gradientKinds', GRADIENT_KINDS],
    ['layouts', LAYOUT_KINDS],
    ['wallpapers', WALLPAPER_IDS],
  ] as const)('%s match in order', (key, values) => {
    expect(vocabulary[key]).toEqual([...values])
  })

  it('has the same typed layout param choices', () => {
    expect(vocabulary.layoutParamChoices).toEqual(LAYOUT_PARAM_CHOICES)
  })

  // the server keeps its own copy of the washes (ThemeContrast counts them as background tones), pinned to this file
  it('has the same wallpaper tones, per id and mode', () => {
    const tones = Object.fromEntries(WALLPAPER_IDS.map((id) => [id, { light: wallpaperTones(id, 'light'), dark: wallpaperTones(id, 'dark') }]))
    expect(vocabulary.wallpaperTones).toEqual(tones)
  })

  it('lists nothing the frontend does not know', () => {
    expect(Object.keys(vocabulary).sort()).toEqual(
      [
        'ambientLayers', 'overlayFx', 'cursors', 'fonts', 'transitions', 'easings', 'motionLevels', 'backgroundTypes',
        'gradientKinds', 'layouts', 'layoutParamChoices', 'wallpapers', 'wallpaperTones',
      ].sort(),
    )
  })
})
