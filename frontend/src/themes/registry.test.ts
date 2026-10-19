import { describe, expect, it } from 'vitest'
import { CLICK_ZONES, MIDNIGHT_THEME, SITE_THEME, WORLD_THEMES, wallpaperOf, type SiteThemeEntry, type WorldThemeEntry } from './registry'
import { SITE_TOKENS } from './siteTokens'
import { TOKEN_NAMES, WALLPAPER_TOKEN_NAMES, type WallpaperTokenSet } from './tokens'

const WORLD_IDS = ['peacock', 'cosmos', 'philosophy', 'abstract', 'legends', 'monsoon', 'diwali', 'botanical', 'ocean']
const PARTICLES = ['hearts', 'petals', 'feathers', 'stars', 'ink', 'paint', 'rain', 'sparks', 'leaves', 'bubbles']
const MODES = ['light', 'dark'] as const

const siteEntries: [string, SiteThemeEntry][] = [
  ['site', SITE_THEME],
  ['midnight', MIDNIGHT_THEME],
]
const worldEntries = Object.entries(WORLD_THEMES) as [string, WorldThemeEntry][]

/** Every vocabulary token missing from a site set, as "mode:token". */
function missingTokens(entry: SiteThemeEntry): string[] {
  return MODES.flatMap((mode) => {
    const set = entry.tokens[mode] as { tokens?: Record<string, unknown> } | undefined
    return TOKEN_NAMES.filter((name) => {
      const v = set?.tokens?.[name]
      return typeof v !== 'string' || v.trim() === ''
    }).map((name) => `${mode}:${name}`)
  })
}

/** Wallpaper problems of a world theme per mode: "mode:missing:token" or "mode:forbidden:token". */
function wallpaperProblems(entry: WorldThemeEntry): string[] {
  const allowed: readonly string[] = WALLPAPER_TOKEN_NAMES
  return MODES.flatMap((mode) => {
    const tokens = (entry.wallpaper[mode]?.tokens ?? {}) as Record<string, unknown>
    const missing = WALLPAPER_TOKEN_NAMES.filter((name) => typeof tokens[name] !== 'string' || (tokens[name] as string).trim() === '')
    const forbidden = Object.keys(tokens).filter((name) => !allowed.includes(name))
    return [...missing.map((n) => `${mode}:missing:${n}`), ...forbidden.map((n) => `${mode}:forbidden:${n}`)]
  })
}

describe('theme registry', () => {
  it('has one site theme, the hidden midnight and the nine world themes', () => {
    expect(SITE_THEME.tokens).toBe(SITE_TOKENS)
    expect(Object.keys(WORLD_THEMES).sort()).toEqual([...WORLD_IDS].sort())
  })

  it.each(siteEntries)('%s defines every token in light and dark', (name, entry) => {
    expect(missingTokens(entry)).toEqual([])
    // midnight is always night: its light set is its night set
    expect(entry.tokens.light.scheme).toBe(name === 'midnight' ? 'dark' : 'light')
    expect(entry.tokens.dark.scheme).toBe('dark')
    expect(entry.fonts.display.trim()).not.toBe('')
    expect(entry.fonts.quote.trim()).not.toBe('')
  })

  it.each(worldEntries)('world %s defines every wallpaper token in light and dark and nothing else', (_, entry) => {
    expect(wallpaperProblems(entry)).toEqual([])
    expect(Object.keys(entry).sort()).toEqual(['clickEffects', 'decoration', 'edgeRoses', 'label', 'particle', 'wallpaper'])
  })

  it.each([...siteEntries, ...worldEntries])('%s declares decoration, particle, every click zone and edge roses', (_, entry) => {
    expect(entry.label.trim()).not.toBe('')
    expect(entry.decoration === null || typeof entry.decoration === 'function').toBe(true)
    expect(PARTICLES).toContain(entry.particle)
    expect(Object.keys(entry.clickEffects).sort()).toEqual([...CLICK_ZONES].sort())
    for (const zone of CLICK_ZONES) expect(entry.clickEffects[zone]).toMatch(/^[a-z]+(-[a-z]+)*$/)
    expect(typeof entry.edgeRoses).toBe('boolean')
  })

  it('the site completeness check catches a missing token', () => {
    const rest = Object.fromEntries(Object.entries(SITE_THEME.tokens.dark.tokens).filter(([name]) => name !== 'paper-ink'))
    const broken = { ...SITE_THEME, tokens: { ...SITE_THEME.tokens, dark: { ...SITE_THEME.tokens.dark, tokens: rest } } } as unknown as SiteThemeEntry
    expect(missingTokens(broken)).toEqual(['dark:paper-ink'])
  })

  it('the wallpaper check fails a world theme that sets a forbidden token or misses one', () => {
    const cosmos = WORLD_THEMES.cosmos
    const smuggled = { tokens: { ...cosmos.wallpaper.dark.tokens, text: '#ff0000', accent: '#00ff00' } }
    const thin = Object.fromEntries(Object.entries(cosmos.wallpaper.light.tokens).filter(([name]) => name !== 'bg-wash'))
    const broken = { ...cosmos, wallpaper: { light: { tokens: thin }, dark: smuggled } } as unknown as WorldThemeEntry
    expect(wallpaperProblems(broken)).toEqual(['light:missing:bg-wash', 'dark:forbidden:text', 'dark:forbidden:accent'])
  })

  it('the type system rejects a wallpaper that carries a non-wallpaper token', () => {
    const wall = wallpaperOf(SITE_TOKENS.light)
    // @ts-expect-error text is not a wallpaper token
    const literal: WallpaperTokenSet = { tokens: { ...wall.tokens, text: '#000000' } }
    const full = SITE_TOKENS.light.tokens
    // @ts-expect-error a full token set is not a wallpaper either, even when not written as a literal
    const variable: WallpaperTokenSet = { tokens: full }
    expect([literal, variable]).toHaveLength(2)
  })

  it('placeholder wallpapers are the site theme background for now (Phase F designs them)', () => {
    for (const [, entry] of worldEntries) {
      for (const mode of MODES) {
        for (const name of WALLPAPER_TOKEN_NAMES) expect(entry.wallpaper[mode].tokens[name]).toBe(SITE_TOKENS[mode].tokens[name])
      }
    }
  })

  it('the item 3 particle defaults hold', () => {
    expect(SITE_THEME.particle).toBe('hearts')
    expect(WORLD_THEMES.peacock.particle).toBe('hearts')
    expect(WORLD_THEMES.philosophy.particle).toBe('petals')
    expect(WORLD_THEMES.cosmos.edgeRoses).toBe(false)
  })
})
