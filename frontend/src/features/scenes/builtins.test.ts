import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { sceneLayoutSchema } from './layouts/schema'
import { sceneThemeSchema } from './theme/schema'

// The server's built-ins are the single source of truth (backend/src/main/resources/scenes/**). Parsing each with the
// zod schemas proves the frontend and backend schemas have not drifted.
const SCENES = new URL('../../../../backend/src/main/resources/scenes/', import.meta.url)

function files(folder: string): [string, unknown][] {
  const dir = new URL(`${folder}/`, SCENES)
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => [name, JSON.parse(readFileSync(new URL(name, dir), 'utf8')) as unknown])
}

const THEMES = files('themes')
const LAYOUTS = files('layouts')

describe('backend built-in scenes', () => {
  it('ships the twenty-eight themes and thirty-one layouts of the plans', () => {
    expect(THEMES.map(([name]) => name.replace('.json', ''))).toEqual(
      [
        'twilight-blend', 'starlit-portal', 'floating-isles', 'firefly-forest', 'cotton-candy-sky', 'golden-hour',
        'love-letter', 'rose-petal-drift', 'aurora-night', 'moonlit-lake', 'sakura-breeze', 'monsoon-window',
        'festival-of-lights', 'vintage-film', 'ocean-sunset', 'winter-snowfall', 'nebula-dream', 'candlelight',
        'paper-hearts', 'minimal-blush', 'royal-peacock', 'marigold-mandap', 'mehndi-night', 'lavender-dusk',
        'emerald-forest', 'midnight-roses', 'desert-dunes', 'blue-pottery',
      ].sort(),
    )
    expect(LAYOUTS).toHaveLength(31)
  })

  it.each(THEMES)('%s parses with the zod theme schema, with a light and a dark look', (name, file) => {
    const theme = sceneThemeSchema.parse(file)
    expect(`${theme.id}.json`).toBe(name)
    expect(theme.definition.palette.light).toBeDefined()
    expect(theme.definition.palette.dark).toBeDefined()
    expect(theme.definition.background.value.light).toBeDefined()
    expect(theme.definition.background.value.dark).toBeDefined()
    expect(theme.definition.background.type).not.toBe('image') // no built-in needs a photo from the library
  })

  it.each(LAYOUTS)('%s parses with the zod layout schema and names its own preset', (name, file) => {
    const layout = sceneLayoutSchema.parse(file)
    expect(`${layout.id}.json`).toBe(name)
    expect(layout.definition.layout).toBe(layout.id)
  })
})
