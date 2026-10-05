/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const FILES = ['PolaroidTable/PolaroidTable', 'Postcards/Postcards', 'MemoryWall/MemoryWall'].map((f) => `${f}.module.scss`)

/** Source without comments; `//` after a colon is a URL, not a comment. */
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

describe('paper worlds style only through theme tokens', () => {
  it.each(FILES)('%s has no colour literals or theme selectors', (file) => {
    const css = stripComments(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'))
    expect(css.match(/(?:#|%23)[0-9a-fA-F]{3,8}\b/g)).toBeNull()
    expect(css.match(/\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch)\(/gi)).toBeNull()
    expect(css.match(/(?<![-\w$])(?:white|black|red|gray|grey|gold|brown)(?![-\w])/gi)).toBeNull()
    expect(css.match(/\$[\w-]*(?:color|colour)[\w-]*\s*:/gi)).toBeNull()
    expect(css).not.toMatch(/:global\(|\[data-(?:theme|midnight|palette|mode)/)
  })
})
