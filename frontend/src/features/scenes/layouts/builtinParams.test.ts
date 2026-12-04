import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { REGISTERED_LAYOUT_IDS, SCENE_LAYOUTS } from './registry'
import { sceneLayoutSchema, type LayoutKind } from './schema'

// The server's built-in layouts (backend/src/main/resources/scenes/layouts) and the registry must agree: every
// registered id has a built-in, every registered built-in passes its layout's params schema, and the registry's
// defaults and mobile fallback are the built-in's own, so a chapter that names a built-in looks like its defaults.
const DIR = new URL('../../../../../backend/src/main/resources/scenes/layouts/', import.meta.url)
const BUILT_INS = new Map(
  readdirSync(DIR)
    .filter((name) => name.endsWith('.json'))
    .map((name) => {
      const layout = sceneLayoutSchema.parse(JSON.parse(readFileSync(new URL(name, DIR), 'utf8')))
      return [layout.id, layout] as const
    }),
)

describe('registry against the built-in layouts', () => {
  it('every registered id is a built-in layout', () => {
    expect(REGISTERED_LAYOUT_IDS.filter((id) => !BUILT_INS.has(id))).toEqual([])
  })

  it.each([...REGISTERED_LAYOUT_IDS])('%s: its built-in passes the params schema, and the defaults are its params', (id) => {
    const entry = SCENE_LAYOUTS[id]!
    const builtIn = BUILT_INS.get(id)!
    const parsed = entry.paramsSchema.safeParse(builtIn.definition.params ?? {})
    expect(parsed.error?.issues ?? []).toEqual([])
    expect(entry.defaults).toEqual(builtIn.definition.params)
    expect(entry.mobileFallback).toBe((builtIn.definition.mobileFallback ?? null) as LayoutKind | null)
  })
})
