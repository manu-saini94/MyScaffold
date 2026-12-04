/**
 * A layout's params schema (features/scenes/layouts/*\/params.ts) read as form controls, so the editor always offers
 * exactly the keys, bounds and choices the schema checks: the shared typed keys first, then the layout's own. Keys
 * the schema does not type (the bounded catch-all map) are left to the Advanced JSON.
 */
import type { z } from 'zod'

export type ParamControl =
  | { key: string; kind: 'number'; min: number; max: number; step: number }
  | { key: string; kind: 'choice'; options: readonly string[] }
  | { key: string; kind: 'flag' }
  | { key: string; kind: 'text' }

/** The zod 4 runtime shape this walk relies on (classic schemas expose it as `.def`). */
interface Node {
  def: { type: string; left?: Node; right?: Node; innerType?: Node }
  shape?: Record<string, Node>
  options?: readonly string[]
  minValue?: number | null
  maxValue?: number | null
  isInt?: boolean
}

const node = (schema: unknown) => schema as Node

function unwrap(n: Node): Node {
  return (n.def.type === 'optional' || n.def.type === 'nullable') && n.def.innerType ? unwrap(n.def.innerType) : n
}

function step(min: number, max: number, int: boolean): number {
  if (int) return 1
  const span = max - min
  return span <= 2 ? 0.01 : span <= 20 ? 0.1 : 1
}

function controlOf(key: string, schema: Node): ParamControl | null {
  const n = unwrap(schema)
  switch (n.def.type) {
    case 'number': {
      const min = n.minValue ?? 0
      const max = n.maxValue ?? 100
      return { key, kind: 'number', min, max, step: step(min, max, !!n.isInt) }
    }
    case 'boolean':
      return { key, kind: 'flag' }
    case 'enum':
      return { key, kind: 'choice', options: n.options ?? [] }
    case 'string':
      return { key, kind: 'text' }
    default:
      return null
  }
}

function collect(n: Node, out: Map<string, ParamControl>): void {
  if (n.def.type === 'intersection') {
    if (n.def.left) collect(n.def.left, out)
    if (n.def.right) collect(n.def.right, out)
    return
  }
  for (const [key, child] of Object.entries(n.shape ?? {})) {
    const control = controlOf(key, child)
    if (control && !out.has(key)) out.set(key, control)
  }
}

export function paramControls(schema: z.ZodType): ParamControl[] {
  const out = new Map<string, ParamControl>()
  collect(node(schema), out)
  return [...out.values()]
}
