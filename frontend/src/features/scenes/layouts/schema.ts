/**
 * The layout schema: the owner's spec shape (docs/our-world-plan.md, Part C), mirroring com.ourstory.admin.
 * SceneDefinitions.LayoutDefinition on the server. A layout names one of the 31 presets, an optional preset to use on
 * small screens instead, and params: the owner's typed keys, plus any other key within the bounded-map rules.
 */
import { z } from 'zod'
import { PARAM_KEY, PARAMS_MAX, paramValueSchema, sceneSchema } from '../schemaShared'

export const LAYOUT_KINDS = [
  'netflix-rows', 'ken-burns', 'masonry', 'polaroid-scatter', 'film-strip', 'timeline', 'scrapbook', 'coverflow',
  'split-story', 'card-stack', 'bento', 'heart-mosaic', 'constellation', 'parallax-scroll', 'magazine',
  'gallery-wall', 'map-journey', 'orbit', 'envelopes', 'letterbox', 'postcards', 'photo-booth', 'clothesline',
  'calendar', 'filmstrip-reel', 'hero-spotlight', 'justified-rows', 'mosaic-quilt', 'flower-bloom', 'wave-ribbon',
  'diary-pages',
] as const

/** The closed choices of the owner's typed layout params. */
export const LAYOUT_PARAM_CHOICES = {
  shadow: ['none', 'soft', 'glow'],
  captionPosition: ['overlay', 'below', 'side', 'hidden'],
  captionStyle: ['typewriter', 'fade', 'static'],
  entranceAnimation: ['fade', 'rise', 'scale', 'stagger', 'none'],
  hoverEffect: ['lift', 'tilt', 'zoom', 'none'],
} as const

export const layoutParamsSchema = z
  .object({
    columns: z.number().int().min(1).max(12).optional(),
    gap: z.number().min(0).max(200).optional(),
    aspectRatio: z.string().regex(/^[1-9][0-9]?\/[1-9][0-9]?$/, 'must be a ratio like 4/5').optional(),
    cardRadius: z.number().min(0).max(100).optional(),
    shadow: z.enum(LAYOUT_PARAM_CHOICES.shadow).optional(),
    captionPosition: z.enum(LAYOUT_PARAM_CHOICES.captionPosition).optional(),
    captionStyle: z.enum(LAYOUT_PARAM_CHOICES.captionStyle).optional(),
    autoplay: z.boolean().optional(),
    intervalMs: z.number().int().min(500).max(60000).optional(),
    entranceAnimation: z.enum(LAYOUT_PARAM_CHOICES.entranceAnimation).optional(),
    hoverEffect: z.enum(LAYOUT_PARAM_CHOICES.hoverEffect).optional(),
  })
  .catchall(paramValueSchema)
  .refine((params) => Object.keys(params).length <= PARAMS_MAX, `must have at most ${PARAMS_MAX} entries`)
  .refine((params) => Object.keys(params).every((key) => PARAM_KEY.test(key)), 'keys must be camelCase')

export const layoutDefinitionSchema = z.strictObject({
  layout: z.enum(LAYOUT_KINDS),
  mobileFallback: z.enum(LAYOUT_KINDS).nullish(),
  params: layoutParamsSchema.nullish(),
})

/** A layout with its id and name: a built-in file, or a chapter's resolved layout from the viewer API. */
export const sceneLayoutSchema = sceneSchema(layoutDefinitionSchema)

export type LayoutKind = (typeof LAYOUT_KINDS)[number]
export type LayoutParams = z.infer<typeof layoutParamsSchema>
export type LayoutDefinition = z.infer<typeof layoutDefinitionSchema>
export type SceneLayout = z.infer<typeof sceneLayoutSchema>
