import { describe, expect, it } from 'vitest'
import { CLICK_ZONES, PALETTES, SELECTABLE_PALETTES, DEFAULT_PALETTE, WORLD_THEMES, type ThemeEntry } from './registry'
import { TOKEN_NAMES } from './tokens'

const WORLD_IDS = ['peacock', 'cosmos', 'philosophy', 'abstract', 'legends', 'monsoon', 'diwali', 'botanical', 'ocean']
const PARTICLES = ['hearts', 'petals', 'feathers', 'stars', 'ink', 'paint', 'rain', 'sparks', 'leaves', 'bubbles']

const entries: [string, ThemeEntry][] = [
  ...Object.entries(PALETTES).map(([id, e]) => [`palette ${id}`, e] as [string, ThemeEntry]),
  ...Object.entries(WORLD_THEMES).map(([id, e]) => [`world ${id}`, e] as [string, ThemeEntry]),
]

/** Every vocabulary token missing from a set, as "mode:token". */
function missingTokens(entry: ThemeEntry): string[] {
  return (['light', 'dark'] as const).flatMap((mode) => {
    const set = entry.tokens[mode] as { tokens?: Record<string, unknown> } | undefined
    return TOKEN_NAMES.filter((name) => {
      const v = set?.tokens?.[name]
      return typeof v !== 'string' || v.trim() === ''
    }).map((name) => `${mode}:${name}`)
  })
}

describe('theme registry', () => {
  it('registers the three selectable palettes (royal default), the hidden midnight and the nine world themes', () => {
    expect([...SELECTABLE_PALETTES]).toEqual(['royal', 'love', 'rose'])
    expect(DEFAULT_PALETTE).toBe('royal')
    expect(Object.keys(PALETTES).sort()).toEqual(['love', 'midnight', 'rose', 'royal'])
    expect(Object.keys(WORLD_THEMES).sort()).toEqual([...WORLD_IDS].sort())
  })

  it.each(entries)('%s defines every token in light and dark', (name, entry) => {
    expect(missingTokens(entry)).toEqual([])
    // midnight is always night: its light set is its night set
    expect(entry.tokens.light.scheme).toBe(name === 'palette midnight' ? 'dark' : 'light')
    expect(entry.tokens.dark.scheme).toBe('dark')
  })

  it.each(entries)('%s declares fonts, decoration, particle, every click zone and edge roses', (_, entry) => {
    expect(entry.label.trim()).not.toBe('')
    expect(entry.fonts.display.trim()).not.toBe('')
    expect(entry.fonts.quote.trim()).not.toBe('')
    expect(entry.decoration === null || typeof entry.decoration === 'function').toBe(true)
    expect(PARTICLES).toContain(entry.particle)
    expect(Object.keys(entry.clickEffects).sort()).toEqual([...CLICK_ZONES].sort())
    for (const zone of CLICK_ZONES) expect(entry.clickEffects[zone]).toMatch(/^[a-z]+(-[a-z]+)*$/)
    expect(typeof entry.edgeRoses).toBe('boolean')
  })

  it('the completeness check catches a missing token', () => {
    const royal = PALETTES.royal
    const rest = Object.fromEntries(Object.entries(royal.tokens.dark.tokens).filter(([name]) => name !== 'paper-ink'))
    const broken = { ...royal, tokens: { ...royal.tokens, dark: { ...royal.tokens.dark, tokens: rest } } } as unknown as ThemeEntry
    expect(missingTokens(broken)).toEqual(['dark:paper-ink'])
  })

  it('the item 3 particle defaults hold', () => {
    expect(PALETTES.royal.particle).toBe('hearts')
    expect(WORLD_THEMES.peacock.particle).toBe('hearts')
    expect(WORLD_THEMES.philosophy.particle).toBe('petals')
    expect(WORLD_THEMES.cosmos.edgeRoses).toBe(false)
  })
})
