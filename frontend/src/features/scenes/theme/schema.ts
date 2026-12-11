/**
 * The theme schema: the owner's spec shape (docs/our-world-plan.md, Part B), mirroring com.ourstory.admin.
 * SceneDefinitions on the server, which stays the authority. Theme values become CSS, so everything is STRUCTURED, never
 * free CSS text: colours are hex or rgb() only, gradients are {kind, angle, stops} that our code turns into CSS, a
 * background image is a media id from our own library, a live background is one of the app's own wallpapers or an
 * uploaded video's reference (`video:<id>`, Phase 2c), every other choice is a closed list,
 * audio is a bundled same-origin song (never an external URL) and ambient params are a bounded map. Every theme has a light AND a dark look
 * (decision D7); the global toggle picks one. Muted text is derived from `text` at render time. Unknown fields are
 * errors (strict objects), as on the server.
 */
import { z } from 'zod'
import { isSongPath } from '../../../services/music'
import { colorSchema, paramsSchema, sceneSchema } from '../schemaShared'
import { WALLPAPER_IDS } from '../wallpapers/catalog'
import { isWallpaperRef, type WallpaperRef } from '../wallpapers/videos'

export const SCENE_AMBIENT_IDS = [
  'none', 'starfield', 'petals', 'fireflies', 'merged', 'blossoms', 'bokeh', 'snow', 'rain', 'dust', 'lanterns',
  'embers', 'hearts', 'aurora', 'clouds', 'nebula', 'waves', 'isles', 'rune-ring', 'glass-rain',
] as const
/** The owner's six effects plus `bloom` (a pre-blurred glow layer). */
export const OVERLAY_FX = ['grain', 'lightLeak', 'vignette', 'bokeh', 'scanlines', 'blur', 'bloom'] as const
export const CURSOR_IDS = ['none', 'glow', 'magnetic', 'trail-hearts', 'trail-sparkles'] as const
export const FONT_IDS = [
  'fraunces', 'inter', 'system-serif', 'system-sans', 'system-mono', 'great-vibes', 'alex-brush',
] as const
export const SCENE_TRANSITION_IDS = [
  'crossfade', 'color-morph', 'portal', 'typewriter', 'match-cut', 'letter-reveal', 'zoom-through', 'shutter',
  'liquid-wipe', 'bloom', 'film-burn', 'particle-dissolve', 'camera-parallax', 'svg-morph', 'page-turn',
  'magnetic-cursor',
] as const
/** For a chapter's transition (world.transitionEasing); themes carry no easing. */
export const EASING_IDS = [
  'linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'ease-out-expo', 'ease-in-out-cubic', 'back-out',
] as const
export const MOTION_LEVELS = ['low', 'medium', 'high'] as const
export const BACKGROUND_TYPES = ['gradient', 'image', 'solid', 'live'] as const
export const GRADIENT_KINDS = ['linear', 'radial', 'conic'] as const

export const TRANSITION_MS_MIN = 100
export const TRANSITION_MS_MAX = 6000
export const OVERLAYS_MAX = 6
const MEDIA_ID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/
const MUSIC_URL_MAX = 500

const unit = z.number().min(0).max(1)
const modes = <T extends z.ZodType>(look: T) => z.strictObject({ light: look, dark: look })

const paletteSchema = z.strictObject({
  bg: colorSchema,
  bgAlt: colorSchema,
  surface: colorSchema,
  accent: colorSchema,
  accent2: colorSchema,
  text: colorSchema,
  glow: colorSchema,
})

export const gradientSchema = z.strictObject({
  kind: z.enum(GRADIENT_KINDS),
  angle: z.number().int().min(0).max(360),
  stops: z.array(z.strictObject({ color: colorSchema, at: z.number().int().min(0).max(100) })).min(2).max(8),
})

/** `value` holds a light and a dark side shaped by `type`. Only a gradient animates. */
const backgroundSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('solid'), value: modes(colorSchema), animateGradient: z.literal(false).nullish() }),
  z.strictObject({ type: z.literal('gradient'), value: modes(gradientSchema), animateGradient: z.boolean().nullish() }),
  z.strictObject({
    type: z.literal('image'),
    value: modes(z.string().regex(MEDIA_ID, 'must be a media id')),
    animateGradient: z.literal(false).nullish(),
  }),
  /**
   * Per mode, one of the app's own live wallpapers or `video:<id>`, a video the admin uploaded (features/scenes/
   * wallpapers): never a file name or a URL.
   */
  z.strictObject({
    type: z.literal('live'),
    value: modes(z.custom<WallpaperRef>((v) => isWallpaperRef(v), { message: 'must be a wallpaper id or video:<id>' })),
    animateGradient: z.literal(false).nullish(),
  }),
])

export const themeDefinitionSchema = z.strictObject({
  palette: modes(paletteSchema),
  background: backgroundSchema,
  ambient: z.strictObject({
    layer: z.enum(SCENE_AMBIENT_IDS),
    density: unit,
    speed: z.number().min(0).max(3),
    /** Overrides the palette glow; both looks or none. */
    color: modes(colorSchema).nullish(),
    params: paramsSchema,
  }),
  overlays: z
    .array(z.strictObject({ fx: z.enum(OVERLAY_FX), intensity: unit }))
    .max(OVERLAYS_MAX)
    .refine((list) => new Set(list.map((o) => o.fx)).size === list.length, 'must not list the same effect twice'),
  typography: z
    .strictObject({
      accentFont: z.enum(FONT_IDS).nullish(),
      headingWeight: z.number().int().min(100).max(900).nullish(),
    })
    .nullish(),
  cursor: z.enum(CURSOR_IDS).nullish(),
  audio: z
    .strictObject({
      src: z
        .string()
        .min(1)
        .max(MUSIC_URL_MAX)
        .refine(isSongPath, 'must be a bundled song like /assets/music/your-song.mp3'),
      volume: unit,
      loop: z.boolean(),
    })
    .nullish(),
  /** The id a chapter uses when it sets none; duration and easing are the chapter's (or `defaultTransitionMs`). */
  defaultTransition: z.enum(SCENE_TRANSITION_IDS),
  defaultTransitionMs: z.number().int().min(TRANSITION_MS_MIN).max(TRANSITION_MS_MAX).nullish(),
  motion: z.enum(MOTION_LEVELS),
  /** A 4-edge frame over the background: a drawn wallpaper's border. A chapter's own frame overrides it. */
  frame: z.enum(WALLPAPER_IDS).nullish(),
  /** Particles fall over a video wallpaper; absent is off. A chapter's own setting overrides it. */
  videoParticles: z.boolean().nullish(),
})

/** A theme with its id and name: a built-in file, or a chapter's resolved theme from the viewer API. */
export const sceneThemeSchema = sceneSchema(themeDefinitionSchema)

export type ThemeDefinition = z.infer<typeof themeDefinitionSchema>
export type SceneTheme = z.infer<typeof sceneThemeSchema>
/** A locked chapter's theme from the viewer API: the look only (no id, name or audio; never a photo background). */
export interface LockedSceneTheme {
  definition: ThemeDefinition
}
export type SceneTransitionId = (typeof SCENE_TRANSITION_IDS)[number]
export type EasingId = (typeof EASING_IDS)[number]
