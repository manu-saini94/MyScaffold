import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { contrastReport } from '../theme/contrastReport'
import { backgroundTones, themeTokens } from '../theme/cssFromTheme'
import { sceneThemeSchema, themeDefinitionSchema, type ThemeDefinition } from '../theme/schema'
import { WALLPAPERS, wallpaperTones } from './catalog'

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const BASE = sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, 'minimal-blush.json'), 'utf8'))).definition
const live = (light: string, dark: string, extra: Record<string, unknown> = {}) => ({
  ...BASE,
  background: { type: 'live', value: { light, dark }, ...extra },
})

describe('the live background type', () => {
  it('takes a wallpaper id per mode', () => {
    expect(themeDefinitionSchema.safeParse(live('rose-garden', 'lantern-festival')).success).toBe(true)
    expect(themeDefinitionSchema.safeParse(live('rose-garden', 'rose-garden', { animateGradient: false })).success).toBe(true)
  })

  it('refuses an unknown id, a URL, a colour, an animation and extra keys', () => {
    for (const bad of [
      live('rose-garden', 'tulip-field'),
      live('https://example.org/a.png', 'rose-garden'),
      live('#ffffff', 'rose-garden'),
      live('rose-garden', 'rose-garden', { animateGradient: true }),
      live('rose-garden', 'rose-garden', { url: 'x' }),
    ]) {
      expect(themeDefinitionSchema.safeParse(bad).success).toBe(false)
    }
  })

  it('counts the wallpaper wash of the mode as background tones', () => {
    const theme = themeDefinitionSchema.parse(live('sakura-spring', 'lotus-pond')) as ThemeDefinition
    expect(backgroundTones(theme.background, 'light')).toEqual(wallpaperTones('sakura-spring', 'light'))
    expect(backgroundTones(theme.background, 'dark')).toEqual(wallpaperTones('lotus-pond', 'dark'))
  })

  it('writes no image and no id into the tokens: the stops are the wash colours', () => {
    const theme = themeDefinitionSchema.parse(live('sakura-spring', 'lotus-pond')) as ThemeDefinition
    const tokens = themeTokens(theme, 'dark')
    expect(tokens['--scene-background']).toBe('none')
    expect(tokens['--scene-stop-0']).toBe(WALLPAPERS['lotus-pond'].wash.dark.top)
    expect(Object.values(tokens).join(' ')).not.toContain('lotus-pond')
  })

  it('names its tones in the contrast report, and every text role reads on them', () => {
    const theme = themeDefinitionSchema.parse(live('golden-marigold', 'jasmine-night')) as ThemeDefinition
    const report = contrastReport(theme)
    expect(report.light.tones.slice(3).map((t) => t.name)).toEqual(['wallpaper 1', 'wallpaper 2', 'wallpaper 3'])
    expect(report.light.tones.slice(3).map((t) => t.colour)).toEqual(wallpaperTones('golden-marigold', 'light'))
    expect(report.unreadable).toBe(false)
  })
})
