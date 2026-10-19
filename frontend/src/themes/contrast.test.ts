import { describe, expect, it } from 'vitest'
import { contrastRatio } from '../styles/contrast'
import { MIDNIGHT_THEME, SITE_THEME, WORLD_THEMES } from './registry'
import { TEXT_PAIRS } from './tokens'

// Every text-carrying pair in every token set must reach WCAG AA (4.5:1). A world theme changes only the wallpaper,
// so it is checked as the site text over that world's background. A colour edit that breaks readability fails here
// with the set, the pair and the ratio.
const MODES = ['light', 'dark'] as const
const sets = [
  ...MODES.map((mode) => [`site ${mode}`, SITE_THEME.tokens[mode].tokens] as const),
  ...MODES.map((mode) => [`midnight ${mode}`, MIDNIGHT_THEME.tokens[mode].tokens] as const),
  ...Object.entries(WORLD_THEMES).flatMap(([id, entry]) =>
    MODES.map((mode) => [`world ${id} ${mode}`, { ...SITE_THEME.tokens[mode].tokens, ...entry.wallpaper[mode].tokens }] as const),
  ),
]

describe.each(sets)('%s', (_, tokens) => {
  it.each(TEXT_PAIRS.map(([fg, bg]) => [fg, bg]))('--%s on --%s passes AA', (fg, bg) => {
    const ratio = contrastRatio(tokens[fg], tokens[bg])
    expect(ratio, `${tokens[fg]} on ${tokens[bg]} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5)
  })
})
