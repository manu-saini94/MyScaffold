/**
 * Pieces shared by the theme and layout schemas. Mirrors com.ourstory.admin.SceneDefinitions on the server (which stays
 * the authority); builtins.test.ts parses every backend built-in with these schemas and vocabulary.test.ts checks the
 * closed lists against the server's, so the two cannot drift.
 */
import { z } from 'zod'

export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const ID_MAX = 64
export const NAME_MAX = 80

const BYTE = '(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])'
const ALPHA = '(?:0|1|0?\\.[0-9]{1,3}|1\\.0{1,3})'
/** #rgb, #rrggbb, #rrggbbaa, rgb(r, g, b) or rgba(r, g, b, a): nothing else ever reaches CSS. */
export const COLOR = new RegExp(
  `^(?:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|rgba?\\( *${BYTE} *, *${BYTE} *, *${BYTE} *(?:, *${ALPHA} *)?\\))$`,
)

export const PARAMS_MAX = 24
export const PARAM_STRING_MAX = 64
export const PARAM_KEY = /^[a-z][a-zA-Z0-9]{0,31}$/
/** Plain words, numbers and a few separators: no quotes, semicolons, braces, slashes, parentheses or url(). */
const PARAM_STRING = /^[A-Za-z0-9 _.,:#%+-]*$/
const PARAM_NUMBER_MAX = 1_000_000

export const colorSchema = z.string().regex(COLOR, 'must be a hex colour (#rrggbb) or rgb(r, g, b)')

export const sceneIdSchema = z.string().max(ID_MAX).regex(SLUG, 'must be kebab-case (a-z, 0-9, hyphens)')

export const paramValueSchema = z.union([
  z.number().finite().min(-PARAM_NUMBER_MAX).max(PARAM_NUMBER_MAX),
  z.boolean(),
  z.string().max(PARAM_STRING_MAX).regex(PARAM_STRING),
])

/** A bounded map of numbers, booleans and short plain strings; absent or null means no params. */
export const paramsSchema = z
  .record(z.string().regex(PARAM_KEY), paramValueSchema)
  .refine((params) => Object.keys(params).length <= PARAMS_MAX, `must have at most ${PARAMS_MAX} entries`)
  .nullish()

/** `{ id, name, definition }`: a built-in file, and what the viewer API sends for a chapter. */
export function sceneSchema<T extends z.ZodType>(definition: T) {
  return z.strictObject({
    id: sceneIdSchema,
    name: z.string().trim().min(1).max(NAME_MAX),
    definition,
  })
}
