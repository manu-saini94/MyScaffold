import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrastRatio } from '../../../styles/contrast'
import { SITE_TOKENS } from '../../../themes/siteTokens'
import { backgroundTones } from '../theme/cssFromTheme'
import { mixHex } from '../theme/readableText'
import { sceneThemeSchema, themeDefinitionSchema, type ThemeDefinition } from '../theme/schema'
import { chapterLook } from './chapterTheme'
import {
  isVideoRef,
  isWallpaperRef,
  liveTones,
  PLAIN_VIDEO_SHOW,
  posterUrl,
  rememberVideoTones,
  throughVeil,
  videoIdOf,
  videoTones,
  videoUrl,
} from './videos'

const ID = '01JD3X5W8E2R7T9Y4V6H0Q1P2B'

describe('wallpaper references', () => {
  it('a video reference is video: and an upper-case ULID, exactly', () => {
    expect(isVideoRef(`video:${ID}`)).toBe(true)
    for (const bad of ['video:', `video:${ID.toLowerCase()}`, `VIDEO:${ID}`, `video:${ID} `, `video:${ID}0`, ID, 'video:../x', 42, null]) {
      expect(isVideoRef(bad), String(bad)).toBe(false)
    }
    expect(isWallpaperRef('rose-garden')).toBe(true)
    expect(isWallpaperRef(`video:${ID}`)).toBe(true)
    expect(isWallpaperRef('tulip-field')).toBe(false)
    expect(videoIdOf(`video:${ID}`)).toBe(ID)
    expect(videoIdOf('rose-garden')).toBeNull()
  })

  it('builds same-origin URLs from a valid id only', () => {
    expect(videoUrl(ID)).toBe(`/api/media/${ID}/video`)
    expect(posterUrl(ID)).toBe(`/api/media/${ID}/poster`)
    expect(() => videoUrl('../../admin')).toThrow()
    expect(() => posterUrl('https://x.test/a')).toThrow()
  })

  it('the theme schema takes a drawn id or a video reference per side, and nothing else', () => {
    const base = { type: 'live', value: { light: `video:${ID}`, dark: 'jasmine-night' } }
    const theme = (background: unknown) => ({ ...SAMPLE, background })
    expect(themeDefinitionSchema.safeParse(theme(base)).success).toBe(true)
    for (const bad of [`video:${ID.toLowerCase()}`, 'https://x.test/v.mp4', 'blob:x', 'tulip-field']) {
      expect(themeDefinitionSchema.safeParse(theme({ ...base, value: { light: bad, dark: 'jasmine-night' } })).success, bad).toBe(false)
    }
  })
})

describe('video tones', () => {
  it('keeps only well-formed ids with three #rrggbb tones', () => {
    rememberVideoTones([
      { id: ID, tones: ['#112233', '#445566', '#778899'] },
      { id: '01JD3X5W8E2R7T9Y4V6H0Q1P2C', tones: ['red', '#445566', '#778899'] },
      { id: 'bad', tones: ['#112233', '#445566', '#778899'] },
    ])
    expect(videoTones(ID)).toEqual(['#112233', '#445566', '#778899'])
    expect(videoTones('01JD3X5W8E2R7T9Y4V6H0Q1P2C')).toEqual([])
    expect(videoTones('bad')).toEqual([])
  })

  it('counts a video through the veil, as the server does (ThemeContrast.throughVeil)', () => {
    rememberVideoTones([{ id: ID, tones: ['#ffffff', '#808080', '#000000'] }])
    expect(throughVeil('#ff8000')).toBe('rgba(255, 128, 0, 0.45)')
    expect(liveTones(`video:${ID}`, 'light')).toEqual(['rgba(255, 255, 255, 0.45)', 'rgba(128, 128, 128, 0.45)', 'rgba(0, 0, 0, 0.45)'])
    expect(liveTones('video:01JD3X5W8E2R7T9Y4V6H0Q1P2D', 'light')).toEqual([])
  })

  it('a chapter keeps the tones its response names, so its theme counts them', () => {
    rememberVideoTones([{ id: ID, tones: ['#000000', '#000000', '#000000'] }])
    const look = chapterLook({ definition: SAMPLE }, `video:${ID}`)
    expect(look.theme?.background).toEqual({ type: 'live', value: { light: `video:${ID}`, dark: `video:${ID}` } })
    expect(backgroundTones(look.theme!.background, 'dark')).toEqual(Array(3).fill('rgba(0, 0, 0, 0.45)'))
  })

  // A plain chapter keeps the site's own text colours: through its denser veil, they read on any video, black or white
  // (luminance only grows with each channel, so these two are the worst cases).
  it.each(['light', 'dark'] as const)('the plain veil keeps the site text and muted text at AA in %s mode', (mode) => {
    const { bg, text, 'text-muted': muted } = SITE_TOKENS[mode].tokens
    for (const video of ['#000000', '#ffffff']) {
      const seen = mixHex(video, bg, PLAIN_VIDEO_SHOW * 100)
      expect(contrastRatio(text, seen), `${mode} text over ${video}`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(muted, seen), `${mode} muted over ${video}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})

const SAMPLE: ThemeDefinition = sceneThemeSchema.parse(
  JSON.parse(readFileSync(new URL('../../../../../backend/src/main/resources/scenes/themes/minimal-blush.json', import.meta.url), 'utf8')),
).definition
