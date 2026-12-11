import { describe, expect, it } from 'vitest'
import * as nodeFs from 'node:fs'

// jsdom lays nothing out, so the layout rules are pinned in the stylesheets themselves.
const fs = nodeFs as unknown as { readFileSync(url: URL, enc: 'utf8'): string }
const read = (path: string) => fs.readFileSync(new URL(path, import.meta.url), 'utf8')

/** The block that opens at `selector {`, braces matched. */
function block(css: string, selector: string): string {
  const start = css.indexOf(`\n${selector} {`)
  if (start < 0) throw new Error(`no ${selector}`)
  let depth = 0
  for (let i = css.indexOf('{', start); i < css.length; i++) {
    if (css[i] === '{') depth++
    else if (css[i] === '}' && --depth === 0) return css.slice(start, i + 1)
  }
  throw new Error(`unclosed ${selector}`)
}

const scenes = read('./Scenes.module.scss')
const preview = read('../scenes/preview/Preview.module.scss')

describe('editor and preview columns', () => {
  // the sidebar takes part of the window, so the viewport width says nothing about the room left
  it.each([
    ['preview panes', preview, '.panes', '24rem'],
    ['editor and its preview', scenes, '.editor', '28rem'],
    ['light and dark fields', scenes, '.modes', '16rem'],
  ])('%s sit side by side only when both fit their own container', (_name, css, selector, min) => {
    const rules = block(css, selector)
    expect(rules).toContain(`repeat(auto-fit, minmax(min(100%, ${min}), 1fr))`)
    expect(rules).not.toContain('@include up(')
  })

  it('keeps the preview column sticky only beside the form, never while stacked under it', () => {
    const rules = block(scenes, '.aside')
    expect(rules).toMatch(/@container scene-editor \(min-width: 57\.25rem\) \{\s*position: sticky;/)
    expect(rules).not.toContain('@include up(')
  })
})

describe('44px controls', () => {
  // buttons, fields and checkbox rows take the admin root's floor (Admin.module.scss); a lone link does not
  it('gives the link back to the list its own 2.75rem', () => {
    expect(block(scenes, '.back')).toContain('min-height: 2.75rem;')
  })
})

describe('photos are never cropped', () => {
  it('contains the photo in library thumbnails, picker tiles and posters', () => {
    expect(scenes).toMatch(/img\.whole\.whole \{\s*object-fit: contain;/)
  })
})

const admin = read('./Admin.module.scss')
const chapter = read('./ChapterEditor.module.scss')

describe('chapter look pickers never overlap', () => {
  // a height-capped grid squeezes auto rows down to the options' 44px floor and the drawings spill over each other
  it.each(['.pickerList', '.pickerGroup'])('%s keeps every row as tall as its content', (selector) => {
    const rules = block(admin, selector)
    expect(rules).toContain('grid-auto-rows: max-content;')
    expect(rules).toContain('align-content: start;')
  })
})

describe('one-line rows', () => {
  it('keeps a chapter row on one line at every width, the name truncating', () => {
    expect(block(chapter, '.chapterRow')).toContain('grid-template-columns: minmax(0, 1fr) auto auto;')
    expect(block(chapter, '.chapterRow')).not.toContain('grid-column: 1 / -1')
    const name = block(chapter, '.chapterName')
    expect(name).toContain('text-overflow: ellipsis;')
    expect(name).toContain('white-space: nowrap;')
  })

  it('lines a photo row up: handle, photo, caption and tools, the caption truncating', () => {
    const line = block(chapter, '.momentLine')
    expect(line).toContain('display: flex;')
    expect(line).toContain('align-items: center;')
    expect(block(chapter, '.caption')).toContain('text-overflow: ellipsis;')
    expect(block(chapter, '.momentTools')).toContain('flex-wrap: nowrap;')
  })
})
