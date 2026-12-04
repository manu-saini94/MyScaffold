import { describe, expect, it } from 'vitest'
import { contrastRatio } from '../../styles/contrast'
import { isWorldThemeId, SITE_THEME } from '../../themes/registry'
import { WALLPAPER_TOKEN_NAMES } from '../../themes/tokens'
import { isAmbientId } from './ambient/registry'
import { isTransitionId } from './transitions/registry'
import { JOURNEY_WORLDS, neighbourOf, WORLD_ACCENT_NAMES } from './worlds.config'

const MODES = ['light', 'dark'] as const
const ALLOWED = [...WALLPAPER_TOKEN_NAMES, ...WORLD_ACCENT_NAMES].sort()
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
// Seeded worlds (backend V4__content.sql); a chapter pointing anywhere else has no photos.
const SEEDED = ['where-it-all-began', 'our-firsts', 'adventures-together', 'little-everyday-moments', 'the-question', 'our-forever']

describe('worlds.config', () => {
  it('opens on Our World, then four chapters, in order, with unique ids and orders; no per-person worlds', () => {
    expect(JOURNEY_WORLDS[0]!.title).toBe('Our World')
    expect(JOURNEY_WORLDS.map((w) => w.id)).not.toEqual(expect.arrayContaining(['manu']))
    expect(JOURNEY_WORLDS.map((w) => w.id)).not.toEqual(expect.arrayContaining(['anvi']))
    expect(JOURNEY_WORLDS).toHaveLength(5)
    expect(new Set(JOURNEY_WORLDS.map((w) => w.id)).size).toBe(JOURNEY_WORLDS.length)
    expect(new Set(JOURNEY_WORLDS.map((w) => w.order)).size).toBe(JOURNEY_WORLDS.length)
    const orders = JOURNEY_WORLDS.map((w) => w.order)
    expect(orders).toEqual([...orders].sort((a, b) => a - b))
  })

  it.each(JOURNEY_WORLDS.map((w) => [w.id, w] as const))('%s: known scope, ambient and transition; well-formed source', (_, world) => {
    expect(isWorldThemeId(world.scope)).toBe(true)
    expect(isAmbientId(world.ambient)).toBe(true)
    expect(isTransitionId(world.enterTransition)).toBe(true)
    if (world.source !== undefined) {
      expect(world.source).toMatch(SLUG)
      expect(SEEDED).toContain(world.source)
    }
  })

  it.each(JOURNEY_WORLDS.flatMap((w) => MODES.map((m) => [w.id, m, w.palette[m]] as const)))(
    '%s %s palette sets exactly the wallpaper tokens and the journey accents',
    (_, __, palette) => {
      expect(Object.keys(palette).sort()).toEqual(ALLOWED)
      for (const value of Object.values(palette)) expect(value.trim()).not.toBe('')
    },
  )

  it.each(JOURNEY_WORLDS.flatMap((w) => MODES.map((m) => [w.id, m, w.palette[m]] as const)))(
    '%s %s: the site text stays readable (AA) on the world background',
    (_, mode, palette) => {
      const site = SITE_THEME.tokens[mode].tokens
      for (const bg of [palette.bg, palette['bg-2']]) {
        for (const fg of [site.text, site['text-muted']]) {
          const ratio = contrastRatio(fg, bg)
          expect(ratio, `${fg} on ${bg} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5)
        }
      }
    },
  )

  it('steps to the neighbouring world and wraps around', () => {
    const [first, second] = JOURNEY_WORLDS
    const last = JOURNEY_WORLDS.at(-1)!
    expect(neighbourOf(first!.id, 1).id).toBe(second!.id)
    expect(neighbourOf(first!.id, -1).id).toBe(last.id)
    expect(neighbourOf(last.id, 1).id).toBe(first!.id)
  })
})
