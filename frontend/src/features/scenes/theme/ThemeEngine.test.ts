// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isScopeToken } from './cssFromTheme'
import { applyTheme, clearTheme, parseViewerTheme, SCOPE_ATTR } from './ThemeEngine'
import { sceneThemeSchema } from './schema'

// jsdom gives import.meta.url an http scheme, so the built-ins are found from the frontend folder (vitest's cwd)
const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const load = (id: string) => sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, `${id}.json`), 'utf8')))
const TWILIGHT = load('twilight-blend')
const BLUSH = load('minimal-blush')

/** Inline custom properties the engine owns (--scene-*, the site tokens it takes over) on one element. */
function sceneProps(el: Element): string[] {
  const style = (el as HTMLElement).style
  // <html> carries the site's own --text, --accent...: a leak is a --scene-* value or a site token that reads one
  const leaked = (n: string) => n.startsWith('--scene-') || style.getPropertyValue(n).includes('var(--scene-')
  return Array.from({ length: style.length }, (_, i) => style.item(i)).filter((n) => isScopeToken(n) && leaked(n))
}

/** The page around a scope: site chrome, the admin panel, and content inside the scope. */
function page() {
  document.body.innerHTML = `
    <header id="chrome"></header>
    <main id="app"><div id="scope" ${SCOPE_ATTR}><p id="inside"></p></div><div id="sibling"></div></main>
    <section id="admin"></section>`
  return document.getElementById('scope')!
}

afterEach(() => {
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('style')
})

describe('applyTheme', () => {
  it('writes the tokens on the scope element and nowhere else', () => {
    const scope = page()
    applyTheme(scope, TWILIGHT.definition, 'dark')

    expect(scope.style.getPropertyValue('--scene-bg')).toBe('#121834')
    expect(sceneProps(scope).length).toBeGreaterThan(10)
    for (const el of [document.documentElement, document.body, ...document.querySelectorAll('#chrome, #app, #inside, #sibling, #admin')]) {
      expect(sceneProps(el)).toEqual([])
    }
  })

  it('refuses an element that is not a theme scope', () => {
    page()
    expect(() => applyTheme(document.getElementById('admin')!, TWILIGHT.definition, 'light')).toThrow(/data-theme-scope/)
    expect(sceneProps(document.getElementById('admin')!)).toEqual([])
  })

  it('the global mode picks the palette side', () => {
    const scope = page()
    applyTheme(scope, TWILIGHT.definition, 'light')
    expect(scope.style.getPropertyValue('--scene-text')).toBe('#1f2547')
    applyTheme(scope, TWILIGHT.definition, 'dark')
    expect(scope.style.getPropertyValue('--scene-text')).toBe('#f1ecf7')
  })

  it('drops tokens the new theme does not set, and sets the stylesheet flags', () => {
    const scope = page()
    applyTheme(scope, TWILIGHT.definition, 'light')
    expect(scope.getAttribute('data-scene-drift')).toBe('')
    expect(scope.style.getPropertyValue('--font-heading')).toBe('var(--scene-font-accent)')
    expect(scope.style.getPropertyValue('--scene-font-accent')).toContain("'Alex Brush'")

    applyTheme(scope, { ...BLUSH.definition, typography: null }, 'light')
    expect(scope.style.getPropertyValue('--scene-font-accent')).toBe('')
    expect(scope.style.getPropertyValue('--font-heading')).toBe('')
    expect(scope.style.getPropertyValue('--text')).toBe('var(--scene-text)')
    expect(scope.hasAttribute('data-scene-drift')).toBe(false)
    expect(scope.getAttribute('data-scene-motion')).toBe('low')
  })

  it('morphs the colour tokens on one animation from the old theme to the new', async () => {
    const scope = page()
    const animation = { finished: Promise.resolve(), cancel: vi.fn() }
    const animate = vi.fn(() => animation)
    scope.animate = animate as never

    const applied = applyTheme(scope, BLUSH.definition, 'dark', { from: TWILIGHT.definition, durationMs: 900 })
    await applied.finished

    expect(animate).toHaveBeenCalledTimes(1)
    const [frames, timing] = animate.mock.calls[0] as unknown as [Record<string, string>[], KeyframeAnimationOptions]
    expect(frames[0]!['--scene-bg']).toBe('#121834')
    expect(frames[1]!['--scene-bg']).toBe(BLUSH.definition.palette.dark.bg)
    expect(Object.keys(frames[0]!).every((n) => n.startsWith('--scene-') && n !== '--scene-background')).toBe(true)
    expect(timing.duration).toBe(900)
    expect(timing.easing).toBe('cubic-bezier(0.65, 0, 0.35, 1)')
  })

  it("morphs on the caller's easing when one is given (the stage's transition clock)", () => {
    const scope = page()
    const animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }))
    scope.animate = animate as never
    applyTheme(scope, BLUSH.definition, 'light', { from: TWILIGHT.definition, durationMs: 1300, easing: 'linear' })
    const [, timing] = animate.mock.calls[0] as unknown as [unknown, KeyframeAnimationOptions]
    expect([timing.duration, timing.easing]).toEqual([1300, 'linear'])
  })

  it('applies at once without a duration (reduced motion passes 0)', () => {
    const scope = page()
    const animate = vi.fn()
    scope.animate = animate as never
    applyTheme(scope, BLUSH.definition, 'light', { from: TWILIGHT.definition, durationMs: 0 })
    expect(animate).not.toHaveBeenCalled()
  })

  it('clearTheme removes every token and flag', () => {
    const scope = page()
    applyTheme(scope, TWILIGHT.definition, 'dark')
    clearTheme(scope)
    expect(sceneProps(scope)).toEqual([])
    expect(scope.hasAttribute('data-scene-motion')).toBe(false)
  })
})

describe('parseViewerTheme', () => {
  it('accepts an open chapter theme and a locked look', () => {
    expect(parseViewerTheme(TWILIGHT)).toEqual(TWILIGHT.definition)
    expect(parseViewerTheme({ definition: BLUSH.definition })).toEqual(BLUSH.definition)
  })

  it('anything that does not parse means no theme', () => {
    expect(parseViewerTheme(null)).toBeNull()
    expect(parseViewerTheme(undefined)).toBeNull()
    expect(parseViewerTheme({ definition: { ...BLUSH.definition, motion: 'warp' } })).toBeNull()
    const injected = structuredClone(TWILIGHT)
    injected.definition.palette.dark.bg = 'red;} body{display:none' as never
    expect(parseViewerTheme(injected)).toBeNull()
    expect(parseViewerTheme({ ...TWILIGHT, extra: 1 })).toBeNull()
  })
})
