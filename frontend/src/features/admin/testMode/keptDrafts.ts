import type { z } from 'zod'
import { layoutDefinitionSchema, type LayoutDefinition } from '../../scenes/layouts/schema'
import { themeDefinitionSchema, type ThemeDefinition } from '../../scenes/theme/schema'
import { EMPTY_DRAFT, type WorldDraft } from '../worldForm'

/** What the tab keeps of an editor's unsaved draft. Each parser takes what sessionStorage returned: what it cannot use is dropped. */
export interface KeptScene<D> {
  name: string
  definition: D
}

const isRecord = (raw: unknown): raw is Record<string, unknown> => typeof raw === 'object' && raw !== null && !Array.isArray(raw)

/** Problems of a value that is the right kind of thing: the form can show it, with its error, to be corrected. */
const VALUE_PROBLEMS = new Set(['invalid_format', 'too_small', 'too_big', 'not_multiple_of', 'custom'])

const valueAt = (raw: unknown, path: readonly PropertyKey[]): unknown =>
  path.reduce<unknown>((at, key) => (typeof at === 'object' && at !== null ? (at as Record<PropertyKey, unknown>)[key] : undefined), raw)

/** A missing part, a wrong type or an unknown choice is a wrong shape: the form cannot be drawn from it. */
function editable(raw: unknown, issue: z.core.$ZodIssue): boolean {
  if (VALUE_PROBLEMS.has(issue.code)) return true
  // a string that fits none of its allowed spellings (never a union told apart by a field, which decides the shape)
  return issue.code === 'invalid_union' && !('discriminator' in issue && issue.discriminator) && typeof valueAt(raw, issue.path) === 'string'
}

/** A half-finished draft is kept as it is, invalid values and all; null only for an unusable shape. */
function keptDefinition<D>(schema: z.ZodType<D>, raw: unknown): D | null {
  const parsed = schema.safeParse(raw)
  if (parsed.success) return parsed.data
  return parsed.error.issues.every((issue) => editable(raw, issue)) ? (raw as D) : null
}

function keptScene<D>(schema: z.ZodType<D>, raw: unknown): KeptScene<D> | null {
  if (!isRecord(raw) || typeof raw.name !== 'string') return null
  const definition = keptDefinition(schema, raw.definition)
  return definition === null ? null : { name: raw.name, definition }
}

export const parseKeptTheme = (raw: unknown): KeptScene<ThemeDefinition> | null => keptScene(themeDefinitionSchema, raw)

export const parseKeptLayout = (raw: unknown): KeptScene<LayoutDefinition> | null => keptScene(layoutDefinitionSchema, raw)

/** A chapter draft has the form's exact fields, each of the form's own kind; a draft from an older form is dropped. */
export function parseKeptChapter(raw: unknown): WorldDraft | null {
  if (!isRecord(raw)) return null
  const draft: Record<string, unknown> = {}
  for (const [key, fallback] of Object.entries(EMPTY_DRAFT)) {
    const value = raw[key]
    // `unlockAtSource` is the one field that is null or a string
    const fits = fallback === null ? value === null || typeof value === 'string' : typeof value === typeof fallback
    if (!fits) return null
    draft[key] = value
  }
  return draft as unknown as WorldDraft
}
