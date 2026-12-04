import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { compile } from 'sass'
import { describe, expect, it } from 'vitest'
import { FONT_STACKS } from '../features/scenes/theme/cssFromTheme'
import { MIDNIGHT_THEME, SITE_THEME } from '../themes/registry'

// The owner chose Great Vibes for the site's text and Alex Brush for its headings; the admin keeps Inter and Fraunces
// (docs/our-world-plan.md, "Script font"). These checks keep any stylesheet from quietly bringing back another face as
// the first choice, and the script faces out of the admin.
const SRC = new URL('..', import.meta.url)
const SRC_DIR = SRC.pathname.replace(/^\/([A-Za-z]:)/, '$1')
const ADMIN_DIR = join(SRC_DIR, 'features', 'admin')
const THEMES = new URL('../../../backend/src/main/resources/scenes/themes/', import.meta.url)
const SCRIPT_FIRST = /^\s*'Great Vibes',/
const HEADING_FIRST = /^\s*'Alex Brush', 'Great Vibes',/

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return files(path, ext)
    return ext.test(name) ? [path] : []
  })
}

/** Every stylesheet under the script rules: all but the admin's, which keeps the plain faces. */
const scssFiles = (dir: string) => files(dir, /\.scss$/).filter((file) => !file.startsWith(ADMIN_DIR))

const read = (file: string) => readFileSync(new URL(file, SRC), 'utf8')

/** Every declaration line of every stylesheet, as `file:line  text`. */
function declarations(): { where: string; text: string }[] {
  return scssFiles(SRC_DIR).flatMap((file) =>
    readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .map((text, i) => ({ where: `${relative(SRC_DIR, file)}:${i + 1}`, text: text.trim() })),
  )
}

/** The smallest size `value` can render at, in rem; null when it cannot be read statically. */
function minRem(value: string): number | null {
  if (value.startsWith('max(')) return Infinity
  const clamp = /^clamp\(([^,]+),/.exec(value)
  if (clamp) return minRem(clamp[1]!.trim())
  const unit = /^([\d.]+)(rem|px|em)$/.exec(value)
  if (!unit) return null
  const n = Number(unit[1])
  if (unit[2] === 'px') return n / 16
  return unit[2] === 'em' && n >= 1 ? Infinity : n // an em of the floored parent
}

const FLOOR_REM = 1.125
/** `font: [weight] size[/line-height] family` */
const FONT_SHORTHAND = /^font:\s*(?:\d{3}\s+)?(max\([^)]*\)\)?|[^\s/]+)(?:\/([\d.]+))?\s+(.+?);/

describe('Great Vibes on the site', () => {
  it('the body, script, display and quote fonts all start with Great Vibes', () => {
    const tokens = read('styles/_tokens.scss')
    expect(tokens).toMatch(/--font-body:\s*'Great Vibes',/)
    expect(tokens).toMatch(/--font-script:\s*'Great Vibes',/)
    for (const theme of [SITE_THEME, MIDNIGHT_THEME]) {
      expect(theme.fonts.display).toMatch(SCRIPT_FIRST)
      expect(theme.fonts.quote).toMatch(SCRIPT_FIRST)
    }
  })

  it('the font is bundled (self-hosted) by the entry point', () => {
    expect(read('main.tsx')).toContain("import '@fontsource/great-vibes/latin-400.css'")
  })

  it('form controls inherit the font, and the browser never fakes a bold or italic script', () => {
    const global = read('styles/global.scss')
    expect(global).toMatch(/button,\s*input,\s*select,\s*textarea\s*\{\s*font: inherit;/)
    expect(global).toContain('font-synthesis: none;')
    expect(global).toMatch(/font-size-adjust: ex-height 0\.5;/)
  })

  it('no stylesheet names a font family that bypasses Great Vibes', () => {
    const offenders: string[] = []
    for (const file of scssFiles(SRC_DIR)) {
      const lines = readFileSync(file, 'utf8').split(/\r?\n/)
      lines.forEach((line, i) => {
        const family = /^\s*font-family:\s*(.+?);/.exec(line)?.[1] ?? FONT_SHORTHAND.exec(line.trim())?.[3]
        const stackVar = /^\$\w+:\s*(.+?);/.exec(line)
        const value = family ?? (stackVar && /serif|monospace|cursive|sans/.test(stackVar[1]!) ? stackVar[1] : undefined)
        if (value === undefined) return
        const ok = value.startsWith('var(--font-') || value.startsWith('$') || value === 'inherit' || SCRIPT_FIRST.test(value)
        if (!ok) offenders.push(`${relative(SRC_DIR, file)}:${i + 1}  ${value}`)
      })
    }
    expect(offenders).toEqual([])
  })

  it('no font-size renders below 1.125rem (18px): smaller values are wrapped in max(1.125rem, ...)', () => {
    const small = declarations().flatMap(({ where, text }) => {
      const size = /^font-size:\s*(.+?);/.exec(text)?.[1] ?? FONT_SHORTHAND.exec(text)?.[1]
      if (size === undefined || size === 'inherit') return []
      const min = minRem(size)
      return min !== null && min >= FLOOR_REM ? [] : [`${where}  ${text}`]
    })
    expect(small).toEqual([])
  })

  it('script text is never capitalised or letter-spaced, and shorthands leave room for the ascenders', () => {
    const offenders = declarations().flatMap(({ where, text }) => {
      if (/^text-transform:\s*uppercase/.test(text)) return [`${where}  ${text}`]
      const spacing = /^letter-spacing:\s*([\d.]+)(em|px)/.exec(text)
      if (spacing && Number(spacing[1]) > (spacing[2] === 'em' ? 0.02 : 0.3)) return [`${where}  ${text}`]
      const lineHeight = FONT_SHORTHAND.exec(text)?.[2]
      return lineHeight !== undefined && Number(lineHeight) < 1.3 ? [`${where}  ${text}`] : []
    })
    expect(offenders).toEqual([])
  })

  it('theme accent fonts can pick either script, and every built-in theme heads in Alex Brush', () => {
    expect(FONT_STACKS['great-vibes']).toMatch(SCRIPT_FIRST)
    expect(FONT_STACKS['alex-brush']).toMatch(HEADING_FIRST)
    const names = readdirSync(THEMES).filter((n) => n.endsWith('.json'))
    expect(names).toHaveLength(20)
    for (const name of names) {
      const theme = JSON.parse(readFileSync(new URL(name, THEMES), 'utf8')) as { definition: { typography?: { accentFont?: string } } }
      expect(theme.definition.typography?.accentFont, name).toBe('alex-brush')
    }
  })
})

describe('Alex Brush headings', () => {
  it('the heading token starts with Alex Brush, then Great Vibes, and the font is bundled', () => {
    expect(read('styles/_tokens.scss')).toMatch(/--font-heading: 'Alex Brush', 'Great Vibes',/)
    expect(read('main.tsx')).toContain("import '@fontsource/alex-brush/latin-400.css'")
  })

  it('display type and the heading classes use the heading face, with its own x-height', () => {
    const typography = read('styles/_typography.scss')
    expect(typography).toMatch(/@mixin heading-face \{\s*font-family: var\(--font-heading\);\s*font-size-adjust: ex-height 0\.52;/)
    expect(typography).toMatch(/@mixin display-type\([^)]*\)\) \{\s*@include heading-face;/)
    const headings: [string, string][] = [
      ['features/launcher/Hero.module.scss', '.title'],
      ['features/letters/Letters.module.scss', '.letterTitle'],
      ['features/letters/Letters.module.scss', '.outroTitle'],
      ['features/worlds/Worlds.module.scss', '.letterTitle'],
      ['features/worlds/Worlds.module.scss', '.cardTitle'],
    ]
    for (const [file, selector] of headings) {
      const block = read(file).split(`\n${selector} {`)[1]?.split('\n}')[0] ?? ''
      expect(block, `${file} ${selector}`).toContain('@include heading-face;')
    }
  })

  it('inside a chapter the theme accent font sets the headings, never the running text', () => {
    const scope = read('features/scenes/theme/SceneScope.module.scss')
    expect(scope).not.toMatch(/--font-(display|body|quote):/)
  })
})

/** The body of `@mixin name` (up to its closing brace at column 0) in styles/_typography.scss. */
const mixin = (name: string) => read('styles/_typography.scss').split(`@mixin ${name}`)[1]?.split('\n}')[0] ?? ''
/** The body of the last `selector { ... }` at column 0 in `file` (a shared `a,\nb {` rule comes before b's own). */
const rule = (file: string, selector: string) => read(file).split(`\n${selector} {`).slice(1).at(-1)?.split('\n}')[0] ?? ''

describe('text alignment (docs/wallpapers-plan.md, Phase 3)', () => {
  it('the rhythm tokens: script room, title space, a 42ch (about 65 letters) letter measure, three caption lines, one gutter', () => {
    const tokens = read('styles/_tokens.scss')
    expect(tokens).toMatch(/--script-room: 0\.3em;/)
    expect(tokens).toMatch(/--title-space: var\(--space-4\);/)
    expect(tokens).toMatch(/--signoff-space: var\(--space-5\);/)
    expect(tokens).toMatch(/--paragraph-space: 0\.85em;/)
    expect(tokens).toMatch(/--measure-letter: 42ch;/)
    expect(tokens).toMatch(/--measure-text: 34rem;/)
    expect(tokens).toMatch(/--caption-lines: 3;/)
    expect(tokens).toMatch(/--gutter: clamp\(1\.25rem, [^;]+, 3\.25rem\);/)
  })

  it('a title is centred and balanced, with the same space above and below, also where a gradient sets its clip room', () => {
    const block = mixin('title-block')
    expect(block).toContain('text-align: center;')
    expect(block).toContain('text-wrap: balance;')
    expect(block).toMatch(/@include title-spacing\(\$space\);\s*@supports #\{\$clip-text\} \{\s*@include title-spacing\(\$space\);/)
    const spacing = mixin('title-spacing')
    expect(spacing).toContain('padding-block: var(--script-room);')
    expect(spacing).toContain('margin-block: calc(#{$space} - var(--script-room));')
    expect(spacing).toMatch(/@if \$space == 0 \{\s*\$space: 0px;/)
    expect(mixin('script-clip-room')).toContain('padding-block: var(--script-room);')
  })

  it('a letter is left-aligned, never justified, at the letter measure and centred; its sign-off is centred', () => {
    expect(mixin('running-text')).toMatch(/text-align: start;\s*text-wrap: pretty;/)
    const measure = mixin('letter-measure')
    expect(measure).toContain('@include running-text;')
    expect(measure).toContain('max-inline-size: var(--measure-letter);')
    expect(measure).toContain('margin-inline: auto;')
    expect(measure).toContain('margin-block-start: var(--paragraph-space);')
    const signoff = mixin('signoff')
    expect(signoff).toContain('text-align: center;')
    expect(signoff).toContain('white-space: pre-line;')
    expect(signoff).toContain('margin-block-start: var(--signoff-space);')
    const declarations = scssFiles(SRC_DIR).flatMap((file) => (/text-align:\s*justify/.test(readFileSync(file, 'utf8')) ? [file] : []))
    expect(declarations).toEqual([])
  })

  it('a caption is centred at its photo width and stops after --caption-lines lines, whole where line-clamp is missing', () => {
    expect(mixin('caption-text')).toMatch(/line-height: 1\.6;/)
    const caption = mixin('photo-caption($lines: var(--caption-lines))')
    expect(caption).toContain('@include caption-text;')
    expect(caption).toMatch(/display: block;\s*max-inline-size: 100%;\s*margin-inline: auto;\s*text-align: center;/)
    expect(caption).toMatch(/@supports \(-webkit-line-clamp: 2\) \{\s*display: -webkit-box;\s*-webkit-box-orient: vertical;\s*-webkit-line-clamp: \$lines;\s*overflow: hidden;/)
    // the lines after the clamp are hidden by a mask on the content box, not left to peek through the padding
    expect(caption).toMatch(/line-height: 1\.7;\s*mask-image: linear-gradient\(#000 0 0\);\s*mask-repeat: no-repeat;\s*mask-origin: content-box;\s*mask-position: 50% -1em;\s*mask-size: calc\(100% \+ 2em\) calc\(100% \+ 1em\);/)
    expect(mixin('centred-chip')).toMatch(/inset-inline: 0;\s*inline-size: fit-content;\s*margin-inline: auto;\s*text-align: center;/)
    expect(mixin('gutters')).toContain('padding-inline: max(var(--gutter), env(safe-area-inset-left), env(safe-area-inset-right));')
  })

  it('the letter, the chapter and the captions use the shared mixins', () => {
    expect(rule('features/letters/Letters.module.scss', '.letterTitle')).toMatch(/@include gold-text;[\s\S]*@include title-block;/)
    expect(rule('features/letters/Letters.module.scss', '.letterBody')).toContain('@include letter-measure;')
    expect(rule('features/letters/Letters.module.scss', '.signoff')).toContain('@include signoff;')
    expect(rule('features/world/World.module.scss', '.title')).toMatch(/@include gold-display;\s*@include title-block\(0\);/)
    expect(rule('features/world/World.module.scss', '.introTitle')).toMatch(/@include gold-display;\s*@include title-block\(0\);/)
    expect(rule('features/world/World.module.scss', '.head')).toContain('@include gutters;')
    expect(rule('features/world/World.module.scss', '.intro')).toContain('@include gutters;')
    expect(read('features/scenes/layouts/shared/_layout.scss')).toMatch(/@mixin caption-type \{\s*@include caption-text;\s*\}/)
    // a caption under its photo: the shared mixin first, nothing after it that undoes the clamp's display
    for (const file of ['features/scenes/layouts/masonry/Masonry.module.scss', 'worlds/MemoryWall/MemoryWall.module.scss']) {
      const caption = rule(file, '.caption')
      expect(caption.trimStart(), file).toMatch(/^@include photo-caption;/)
      expect(caption, file).not.toMatch(/^\s{2}display:/m)
    }
    expect(rule('features/scenes/layouts/ken-burns/KenBurns.module.scss', '.overlayCaption')).toMatch(/@include centred-chip;\s*$/)
  })
})

/** The declarations of every compiled rule whose selector is exactly `selector`, in cascade order. */
function compiledRules(file: string, selector: string): string[] {
  const css = compile(join(SRC_DIR, file)).css
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1]!.trim() === selector).map((m) => m[2]!)
}

/** The last value `property` gets in those rules (what wins at equal specificity). */
const winning = (rules: string[], property: string) =>
  rules.flatMap((r) => [...r.matchAll(new RegExp(`(?:^|;)\\s*${property}:\\s*([^;]+)`, 'g'))].map((m) => m[1]!.trim())).at(-1)

describe('the compiled stylesheets keep the alignment', () => {
  it("a letter's sign-off compiles centred: nothing after the mixin turns it back", () => {
    expect(winning(compiledRules('features/letters/Letters.module.scss', '.signoff'), 'text-align')).toBe('center')
    expect(winning(compiledRules('features/letters/Letters.module.scss', '.letterTitle'), 'text-align')).toBe('center')
    expect(winning(compiledRules('features/letters/Letters.module.scss', '.letterBody'), 'text-align')).toBe('start')
  })

  it("the masonry overlay chip is not clipped by the under-photo caption's clamp and mask", () => {
    const overlay = compiledRules('features/scenes/layouts/masonry/Masonry.module.scss', "[data-caption=overlay] .caption")
    expect(winning(overlay, 'overflow')).toBe('visible')
    expect(winning(overlay, 'mask')).toBe('none')
    expect(winning(overlay, 'display')).toBe('block')
  })
})

describe('the admin keeps the plain faces', () => {
  it('no admin file names the script faces', () => {
    const offenders = files(ADMIN_DIR, /\.(scss|tsx?)$/).flatMap((file) =>
      readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .flatMap((text, i) => (/--font-script|Great Vibes|Alex Brush|--font-heading\)/.test(text) ? [`${relative(SRC_DIR, file)}:${i + 1}`] : [])),
    )
    expect(offenders).toEqual([])
  })

  it('the admin scope resets the font tokens, the text size and the x-height normalising', () => {
    const admin = read('features/admin/Admin.module.scss')
    const scope = admin.split("[data-font-scope='plain'] {")[1]?.split('\n}')[0] ?? ''
    expect(scope).toMatch(/--font-body: 'Inter',/)
    expect(scope).toMatch(/--font-display: 'Fraunces',/)
    expect(scope).toMatch(/--font-quote: 'Fraunces',/)
    expect(scope).toMatch(/--font-heading: 'Fraunces',/)
    expect(scope).toContain('font-family: var(--font-body);')
    expect(scope).toContain('font-size: 1rem;')
    expect(scope).toContain('font-size-adjust: none;')
    expect(read('features/admin/AdminApp.tsx').match(/data-font-scope="plain"/g)).toHaveLength(2)
  })
})
