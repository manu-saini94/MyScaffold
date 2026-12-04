import { describe, expect, it } from 'vitest'
import { contrastRatio } from '../../../styles/contrast'
import { SITE_TOKENS } from '../../../themes/siteTokens'
import { PARTICLE_PRESETS } from '../ambient/presets'
import { WALLPAPER_IDS, WALLPAPERS, isWallpaperId, wallpaperTones } from './catalog'

const HEX = /^#[0-9a-f]{6}$/
const MODES = ['light', 'dark'] as const

describe('wallpaper catalog', () => {
  it('is the closed list of the plan, in order', () => {
    expect([...WALLPAPER_IDS]).toEqual([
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
    ])
    expect(Object.keys(WALLPAPERS)).toEqual([...WALLPAPER_IDS])
  })

  it('knows its own ids and nothing else', () => {
    expect(isWallpaperId('rose-garden')).toBe(true)
    expect(isWallpaperId('Rose-Garden')).toBe(false)
    expect(isWallpaperId('constructor')).toBe(false)
    expect(isWallpaperId(42)).toBe(false)
  })

  it.each(WALLPAPER_IDS)('%s has the full contract: label, washes, frame inks and a falling layer', (id) => {
    const w = WALLPAPERS[id]
    expect(w.id).toBe(id)
    expect(w.label.length).toBeGreaterThan(2)
    for (const mode of MODES) {
      for (const c of Object.values(w.wash[mode])) expect(c).toMatch(HEX)
      for (const c of Object.values(w.frame[mode])) expect(c).toMatch(HEX)
      for (const c of Object.values(w.falling.colour[mode])) expect(c).toMatch(HEX)
    }
    expect(PARTICLE_PRESETS[w.falling.kind]).toBeDefined()
    expect(w.falling.density).toBeGreaterThanOrEqual(0)
    expect(w.falling.density).toBeLessThanOrEqual(1)
    expect(w.falling.speed).toBeGreaterThan(0)
    expect(w.falling.speed).toBeLessThanOrEqual(3)
    expect(Math.abs(w.falling.wind)).toBeLessThanOrEqual(1)
  })
})

describe('wallpaperTones', () => {
  it('returns the wash stops of the mode, each once', () => {
    const { wash } = WALLPAPERS['rose-garden']
    expect(wallpaperTones('rose-garden', 'light')).toEqual([...new Set([wash.light.top, wash.light.centre, wash.light.bottom])])
    expect(wallpaperTones('rose-garden', 'dark')).toEqual([...new Set([wash.dark.top, wash.dark.centre, wash.dark.bottom])])
    expect(wallpaperTones('rose-garden', 'light')).not.toEqual(wallpaperTones('rose-garden', 'dark'))
  })

  it('is pure: a fresh array each call that the caller may change', () => {
    const a = wallpaperTones('lotus-pond', 'dark')
    a.push('#000000')
    expect(wallpaperTones('lotus-pond', 'dark')).not.toContain('#000000')
  })

  // The existing theme text colours must stay readable over every wash (the site palette is the reference).
  it.each(WALLPAPER_IDS)('%s keeps the site text and muted text at AA (4.5:1) on every tone, both modes', (id) => {
    for (const mode of MODES) {
      const { text, 'text-muted': muted } = SITE_TOKENS[mode].tokens
      for (const tone of wallpaperTones(id, mode)) {
        expect(contrastRatio(text, tone), `${mode} text on ${tone}`).toBeGreaterThanOrEqual(4.5)
        expect(contrastRatio(muted, tone), `${mode} muted on ${tone}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})
