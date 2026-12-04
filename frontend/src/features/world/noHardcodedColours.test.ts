/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// Group 3 of the colour audit: world shell, letters, story, lightbox and the scene layouts style only through theme tokens.
const ROOTS = ['src/features/world', 'src/features/letters', 'src/features/story', 'src/components/Lightbox', 'src/features/scenes/layouts']
const LITERAL = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(|:global\(|\[data-(?:theme|midnight|palette|mode)/

function scssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name: string) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return scssFiles(path)
    return name.endsWith('.module.scss') || /^_.*\.scss$/.test(name) ? [path] : []
  })
}

describe('colour audit: world, letters, story, lightbox', () => {
  const files = ROOTS.flatMap((root) => scssFiles(resolve(root)))

  it('finds the style modules', () => {
    expect(files.length).toBeGreaterThanOrEqual(4)
  })

  it.each(files)('%s has no colour literals or theme selectors', (file) => {
    const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    const hits = code.split('\n').filter((line: string) => LITERAL.test(line))
    expect(hits).toEqual([])
  })
})
