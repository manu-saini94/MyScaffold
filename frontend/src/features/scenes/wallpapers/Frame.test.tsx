// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { WALLPAPERS } from './catalog'
import { Frame, pieceImage, type FramePieces } from './Frame'

// vitest runs from frontend/ (jsdom's URL is not node's, so no import.meta.url paths here)
const HERE = resolve(process.cwd(), 'src/features/scenes/wallpapers')
const SPRITES = resolve(process.cwd(), 'src/features/scenes/ambient/wallpaperSprites.ts')

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [path]
  })

const SOURCES = [...files(HERE).filter((f) => /\.(tsx?|scss|html)$/.test(f) && !/\.test\.tsx?$/.test(f)), SPRITES]
const STYLES = readFileSync(join(HERE, 'Wallpaper.module.scss'), 'utf8').replace(/\/\/.*$/gm, '')

const dot = <circle cx="10" cy="10" r="4" fill="var(--wp-bloom)" stroke="var(--wp-line)" />
const PIECES: FramePieces = { corner: dot, trail: dot, spray: dot, hang: dot }
const LIGHT = WALLPAPERS['rose-garden'].frame.light
const DARK = WALLPAPERS['rose-garden'].frame.dark
const decode = (src: string) => decodeURIComponent(src.replace(/^data:image\/svg\+xml;charset=utf-8,/, ''))
const sources = (root: ParentNode) => [...root.querySelectorAll('img')].map((img) => img.getAttribute('src')!)

describe('Frame', () => {
  it('lays the art on the four edges and corners only; the centre holds nothing', () => {
    const { container } = render(<Frame pieces={PIECES} inks={LIGHT} />)
    const frame = container.querySelector('[data-wallpaper-frame]')!
    const parts = [...frame.children].map((el) => (el as HTMLElement).dataset.edge ?? (el as HTMLElement).dataset.corner ?? 'other')
    expect(parts.sort()).toEqual(['bl', 'bottom', 'br', 'left', 'right', 'tl', 'top', 'tr'])
  })

  it('every side carries both the full border and the thin phone vine', () => {
    const { container } = render(<Frame pieces={PIECES} inks={LIGHT} />)
    for (const edge of ['left', 'right']) {
      const side = container.querySelector(`[data-edge="${edge}"]`)!
      expect(side.querySelector('[data-full]')).not.toBeNull()
      expect(side.querySelector('[data-slim]')).not.toBeNull()
    }
    for (const edge of ['top', 'bottom']) {
      const band = container.querySelector(`[data-edge="${edge}"]`)!
      expect(band.querySelector('[data-full]')).not.toBeNull()
      expect(band.querySelector('[data-slim]')).not.toBeNull()
    }
  })

  it('draws each piece once and shows it as an image: no live SVG is left on the page', () => {
    const { container } = render(<Frame pieces={PIECES} inks={LIGHT} />)
    expect(container.querySelector('svg')).toBeNull()
    const srcs = sources(container)
    // 4 corners + 3 sprays x 2 sides + 2 hangs + full and slim band per edge
    expect(srcs).toHaveLength(4 + 6 + 2 + 8)
    // the corner, the spray, the hang and four band kinds: drawn once each, reused
    expect(new Set(srcs).size).toBe(7)
  })

  it('every image is inline SVG with the mode inks written in (an image cannot read var())', () => {
    const { container } = render(<Frame pieces={PIECES} inks={LIGHT} />)
    for (const src of sources(container)) {
      expect(src.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true)
      const svg = decode(src)
      expect(svg).not.toContain('var(--')
      expect(svg).toContain(LIGHT.bloom)
      expect(svg).not.toMatch(/url\((?!#)/)
    }
  })

  it('a change of mode re-inks the same drawing', () => {
    const view = render(<Frame pieces={PIECES} inks={LIGHT} />)
    const light = sources(view.container)
    view.rerender(<Frame pieces={PIECES} inks={DARK} />)
    const dark = sources(view.container)
    expect(dark).not.toEqual(light)
    expect(decode(dark[0]!)).toContain(DARK.bloom)
    expect(decode(dark[0]!).replace(DARK.bloom, '').replace(DARK.line, '')).toBe(decode(light[0]!).replace(LIGHT.bloom, '').replace(LIGHT.line, ''))
  })

  it('pieceImage leaves unknown names alone and encodes the markup', () => {
    const src = pieceImage('<svg><path fill="var(--wp-leaf)" stroke="var(--wp-other)"/></svg>', LIGHT)
    expect(decode(src)).toBe(`<svg><path fill="${LIGHT.leaf}" stroke="var(--wp-other)"/></svg>`)
  })
})

describe('phone slimming (Wallpaper.module.scss)', () => {
  const phone = STYLES.slice(STYLES.indexOf('@media (max-width: 600px)'))
  const block = phone.slice(0, phone.indexOf('\n}\n') + 2)

  it('has one phone block at 600px', () => {
    expect(STYLES).toContain('@media (max-width: 600px)')
    expect(block.length).toBeGreaterThan(40)
  })

  it('on phones the full side and top art hides and the thin vines show; corners and bands shrink', () => {
    expect(block).toMatch(/\[data-full\][^{]*\{\s*display:\s*none/)
    expect(block).toMatch(/\[data-slim\][^{]*\{\s*display:\s*block/)
    expect(block).toMatch(/--wp-corner:\s*clamp\(/)
    expect(block).toMatch(/--wp-band:/)
  })

  it('only the four corner clusters sway: the sprays, hangs and bands hold still (fewer moving layers)', () => {
    const block = (selector: string) => {
      const at = STYLES.indexOf(`\n${selector} {`)
      expect(at, selector).toBeGreaterThan(-1)
      return STYLES.slice(at, STYLES.indexOf('\n}\n', at))
    }
    // the sway is attached only to a layer that may move (scratchpad pw/wp-sway-css.mjs checks the cascade in a browser)
    expect(block('.root:not([data-still]) .corner .art')).toMatch(/animation:\s*wp-sway/)
    expect(block('.root:not([data-still])[data-paused] .corner .art')).toMatch(/animation-play-state:\s*paused/)
    for (const still of ['.corner', '.spray', '.hang', '.band']) expect(block(still), still).not.toMatch(/animation(-name)?:/)
    const reduced = STYLES.slice(STYLES.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toMatch(/\.root:not\(\[data-still\]\) \.corner \.art \{\s*animation: none/)
  })

  it('the side sprays, like the hangs, show only from 1100px: narrower, they would reach under the words', () => {
    const at = STYLES.indexOf('\n.spray {')
    expect(STYLES.slice(at, STYLES.indexOf('\n}\n', at))).toMatch(/display:\s*none/)
    const wide = STYLES.slice(STYLES.indexOf('@media (min-width: 1100px)'))
    expect(wide.slice(0, wide.indexOf('\n}\n'))).toMatch(/\.hang,\s*\.spray\s*\{\s*display:\s*block/)
  })

  it('the falling layer fades over the content column, so particles never sit on the words at full strength', () => {
    const at = STYLES.indexOf('\n.falling {')
    const falling = STYLES.slice(at, STYLES.indexOf('\n}\n', at))
    expect(falling).toMatch(/mask-image:\s*linear-gradient\(\s*90deg/)
    expect(falling).toMatch(/var\(--wp-column\)/)
    // the band keeps a faint trace, never full strength
    expect(falling).toMatch(/rgb\(0 0 0 \/ 0\.1\d\)/)
    expect(STYLES).toMatch(/--wp-column:\s*min\(/)
  })

  it('the sway animates transform only and stops for reduced motion and a still layer', () => {
    const keyframes = STYLES.match(/@keyframes [\w-]+ \{[\s\S]*?\n\}/g) ?? []
    expect(keyframes.length).toBeGreaterThanOrEqual(2)
    for (const block of keyframes) expect(block).not.toMatch(/\b(width|height|top|left|margin|padding)\s*:/)
    expect(STYLES).toMatch(/prefers-reduced-motion: reduce/)
    expect(STYLES).toMatch(/\[data-still\][^{]*\{[^}]*animation:\s*none/)
    expect(STYLES).toMatch(/\[data-paused\][^{]*\{[^}]*animation-play-state:\s*paused/)
  })
})

describe('no network', () => {
  it('finds its sources', () => {
    expect(SOURCES.length).toBeGreaterThan(20)
  })

  it.each(SOURCES.map((f) => [relative(HERE, f), f]))('%s loads nothing from outside', (_name, file) => {
    const text = readFileSync(file, 'utf8')
    expect(text).not.toMatch(/\bfetch\s*\(/)
    expect(text).not.toMatch(/XMLHttpRequest|WebSocket|EventSource|sendBeacon|new Image\b/)
    expect(text).not.toMatch(/https?:\/\//)
    expect(text).not.toMatch(/url\(\s*(?!#)/)
    expect(text).not.toMatch(/@import\b|<image\b|xlink:href|\bhref=/)
  })
})
