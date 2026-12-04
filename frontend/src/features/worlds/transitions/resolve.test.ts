import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { EASING_IDS, SCENE_TRANSITION_IDS, sceneThemeSchema, type ThemeDefinition } from '../../scenes/theme/schema'
import { EASE_IN_OUT, REDUCED_MS } from './play'
import { TRANSITIONS } from './registry'
import { EASINGS, easingCss, resolveSceneTransition } from './resolve'
import { LAZY_TRANSITIONS, TRANSITION_IDS } from './types'

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const TWILIGHT = sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, 'twilight-blend.json'), 'utf8'))).definition

const theme = (over: Partial<ThemeDefinition>): ThemeDefinition => ({ ...TWILIGHT, ...over })

describe('the transition vocabulary', () => {
  it('every scene transition id of the vocabulary is implemented', () => {
    expect([...TRANSITION_IDS]).toEqual([...SCENE_TRANSITION_IDS])
    expect(LAZY_TRANSITIONS).toEqual(['particle-dissolve', 'camera-parallax', 'svg-morph', 'page-turn', 'magnetic-cursor'])
  })

  it('the registry holds exactly the implemented ids', () => {
    expect(Object.keys(TRANSITIONS).sort()).toEqual([...TRANSITION_IDS].sort())
    expect(TRANSITION_IDS).toHaveLength(16)
  })

  it('maps every easing id to a CSS easing', () => {
    expect(Object.keys(EASINGS).sort()).toEqual([...EASING_IDS].sort())
    expect(EASINGS['ease-out-expo']).toBe('cubic-bezier(0.16, 1, 0.3, 1)')
    expect(EASINGS['ease-in-out-cubic']).toBe('cubic-bezier(0.65, 0, 0.35, 1)')
    expect(EASINGS['back-out']).toBe('cubic-bezier(0.34, 1.56, 0.64, 1)')
    expect(EASINGS.linear).toBe('linear')
    expect(easingCss('wobble')).toBeNull()
    expect(easingCss(null)).toBeNull()
  })
})

describe('resolveSceneTransition', () => {
  it("takes the chapter's transition, duration and easing first", () => {
    const r = resolveSceneTransition(
      { transitionIn: 'shutter', transitionMs: 1800, transitionEasing: 'back-out', theme: theme({ defaultTransition: 'bloom', defaultTransitionMs: 900 }) },
      false,
    )
    expect(r.entry.id).toBe('shutter')
    expect(r.durationMs).toBe(1800)
    expect(r.easing).toBe('cubic-bezier(0.34, 1.56, 0.64, 1)')
  })

  it("then the theme's default transition and duration", () => {
    const r = resolveSceneTransition({ transitionIn: null, transitionMs: null, transitionEasing: null, theme: theme({ defaultTransition: 'bloom', defaultTransitionMs: 900 }) }, false)
    expect(r.entry.id).toBe('bloom')
    expect(r.durationMs).toBe(900)
    expect(r.easing).toBe(TRANSITIONS.bloom.easing)
  })

  it('then the crossfade at its own length and easing', () => {
    const r = resolveSceneTransition({ theme: null }, false)
    expect(r.entry.id).toBe('crossfade')
    expect(r.durationMs).toBe(TRANSITIONS.crossfade.duration)
    expect(r.easing).toBe(TRANSITIONS.crossfade.easing)
  })

  it('a theme without a default length lets the effect use its own', () => {
    const r = resolveSceneTransition({ theme: theme({ defaultTransition: 'film-burn', defaultTransitionMs: null }) }, false)
    expect([r.entry.id, r.durationMs]).toEqual(['film-burn', TRANSITIONS['film-burn'].duration])
  })

  it('the chapter duration and easing apply to the theme default transition too', () => {
    const r = resolveSceneTransition({ transitionMs: 2500, transitionEasing: 'linear', theme: theme({ defaultTransition: 'zoom-through', defaultTransitionMs: 700 }) }, false)
    expect([r.entry.id, r.durationMs, r.easing]).toEqual(['zoom-through', 2500, 'linear'])
  })

  it('an unknown id becomes the crossfade, keeping the chosen length and easing', () => {
    const r = resolveSceneTransition({ transitionIn: 'wormhole', transitionMs: 1500, transitionEasing: 'ease-out', theme: null }, false)
    expect([r.entry.id, r.durationMs, r.easing]).toEqual(['crossfade', 1500, 'ease-out'])
  })

  it('each lazy effect resolves to its own entry, with the chosen length and easing, without loading its chunk', () => {
    for (const id of LAZY_TRANSITIONS) {
      const r = resolveSceneTransition({ transitionIn: id, transitionMs: 1500, transitionEasing: 'ease-out', theme: null }, false)
      expect([r.entry.id, r.durationMs, r.easing], id).toEqual([id, 1500, 'ease-out'])
      expect(r.entry.preload, id).toBeTypeOf('function')
    }
  })

  it('a lazy theme default resolves to itself too', () => {
    const r = resolveSceneTransition({ theme: theme({ defaultTransition: 'page-turn', defaultTransitionMs: 1100 }) }, false)
    expect([r.entry.id, r.durationMs]).toEqual(['page-turn', 1100])
  })

  it('reduced motion is the short crossfade for the lazy effects too', () => {
    for (const id of LAZY_TRANSITIONS) {
      const r = resolveSceneTransition({ transitionIn: id, transitionMs: 3000, theme: null }, true)
      expect([r.entry.id, r.durationMs], id).toEqual(['crossfade', REDUCED_MS])
    }
  })

  it('reduced motion is always the short crossfade', () => {
    const r = resolveSceneTransition({ transitionIn: 'portal', transitionMs: 3000, transitionEasing: 'back-out', theme: theme({ defaultTransition: 'bloom' }) }, true)
    expect([r.entry.id, r.durationMs, r.easing]).toEqual(['crossfade', REDUCED_MS, EASE_IN_OUT])
  })

  it('ignores a duration outside 100..6000 and an unknown easing', () => {
    const r = resolveSceneTransition({ transitionIn: 'bloom', transitionMs: 99999, transitionEasing: 'wobble', theme: null }, false)
    expect([r.durationMs, r.easing]).toEqual([TRANSITIONS.bloom.duration, TRANSITIONS.bloom.easing])
  })
})
