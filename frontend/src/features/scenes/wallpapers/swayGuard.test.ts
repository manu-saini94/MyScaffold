import { join } from 'node:path'
import { compile } from 'sass'
import { describe, expect, it } from 'vitest'

// Guards the corner sway against the bug the review found: a later, equally specific rule switched the animation back
// on for still, paused and reduced-motion layers. Compiled with the project's sass, as typography.test.ts does, so what
// is checked is the CSS the browser gets (scratchpad pw/wp-sway-css.mjs checks the cascade itself in a browser).
const FILE = join(process.cwd(), 'src/features/scenes/wallpapers/Wallpaper.module.scss')
const GATE = '.root:not([data-still]) .corner .art'
const REDUCED = '@media (prefers-reduced-motion: reduce)'

interface Rule {
  selector: string
  body: string
}

/** The plain rules of a block of CSS (selector and declarations), leaving out nested at-rule blocks. */
function rules(css: string): Rule[] {
  const out: Rule[] = []
  for (const m of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) out.push({ selector: m[1]!.trim(), body: m[2]! })
  return out
}

/** The CSS inside the first `@media` block that starts with `query`. */
function mediaBlock(css: string, query: string): string {
  const at = css.indexOf(query)
  if (at < 0) return ''
  let depth = 0
  const open = css.indexOf('{', at)
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++
    else if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i)
  }
  return ''
}

const css = compile(FILE).css
const reduced = mediaBlock(css, REDUCED)
const outside = css.replace(reduced, '')
const sways = (body: string) => /animation(-name)?:[^;]*wp-sway/.test(body)

describe('the corner sway (compiled Wallpaper.module.scss)', () => {
  it('has exactly one sway rule, behind the still gate', () => {
    const swaying = rules(outside).filter((r) => sways(r.body))
    expect(swaying.map((r) => r.selector)).toEqual([GATE])
  })

  it('no other rule turns an animation back on for the corner art', () => {
    const corner = rules(outside).filter((r) => r.selector.includes('.corner') && r.selector !== GATE)
    for (const r of corner) expect(r.body, r.selector).not.toMatch(/animation(-name)?:\s*(?!none)/)
  })

  it('reduced motion switches that same selector off, inside the media block', () => {
    expect(reduced.length).toBeGreaterThan(0)
    const off = rules(reduced).find((r) => r.selector === GATE)
    expect(off?.body).toMatch(/animation:\s*none/)
    expect(rules(reduced).some((r) => sways(r.body))).toBe(false)
  })
})
