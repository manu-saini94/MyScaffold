import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const FILES = ['Envelope/Envelope.module.scss', 'Constellation/Constellation.module.scss', 'FilmStrip/FilmStrip.module.scss']

/** Source without comments; `//` after a colon is a URL, not a comment. */
function code(path: string): string {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
}

describe('world stylesheets use theme tokens only', () => {
  it.each(FILES)('%s has no hex, rgb, hsl, named colour or theme selector', (path) => {
    const src = code(path)
    expect(src.match(/#[0-9a-fA-F]{3,8}\b|\b(?:rgb|hsl)a?\(|%23[0-9a-fA-F]{3,6}\b|\b(?:white|black)\b(?!-)/g) ?? []).toEqual([])
    expect(src.match(/\[data-(?:theme|midnight|palette|mode)|\$[\w-]*(?:ink|color|gold)\b/g) ?? []).toEqual([])
  })
})
