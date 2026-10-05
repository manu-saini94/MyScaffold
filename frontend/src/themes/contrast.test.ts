import { describe, expect, it } from 'vitest'
import { contrastRatio } from '../styles/contrast'
import { PALETTES, WORLD_THEMES } from './registry'
import { TEXT_PAIRS } from './tokens'

// Every text-carrying pair in every token set must reach WCAG AA (4.5:1). A palette edit that breaks readability
// fails here with the set, the pair and the ratio.
const sets = [
  ...Object.entries(PALETTES).map(([id, e]) => ({ id: `palette ${id}`, entry: e })),
  ...Object.entries(WORLD_THEMES).map(([id, e]) => ({ id: `world ${id}`, entry: e })),
].flatMap(({ id, entry }) => (['light', 'dark'] as const).map((mode) => [`${id} ${mode}`, entry.tokens[mode].tokens] as const))

describe.each(sets)('%s', (_, tokens) => {
  it.each(TEXT_PAIRS.map(([fg, bg]) => [fg, bg]))('--%s on --%s passes AA', (fg, bg) => {
    const ratio = contrastRatio(tokens[fg], tokens[bg])
    expect(ratio, `${tokens[fg]} on ${tokens[bg]} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5)
  })
})

it('rose light keeps the original pure white page', () => {
  expect(PALETTES.rose.tokens.light.tokens.bg).toBe('#ffffff')
})
