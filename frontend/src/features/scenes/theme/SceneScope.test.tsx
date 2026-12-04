// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, waitFor } from '@testing-library/react'
import { createRef } from 'react'
import LightboxImpl from '../../../components/Lightbox/LightboxImpl'
import { bootThemeLayers } from '../../../themes/layers'
import { setHidden, stubCanvas, stubIntersection } from '../ambient/test-canvas'
import { resolveChapterAudio } from './audio'
import { isScopeToken } from './cssFromTheme'
import { cursorAllowed } from './cursor/gate'
import { SceneCursor } from './cursor/SceneCursor'
import { overlaysAt } from './overlays/Overlays'
import { ScenePortal } from './ScenePortal'
import { SceneScope } from './SceneScope'
import { sceneLook, SceneLookContext } from './sceneLook'
import { sceneThemeSchema, type ThemeDefinition } from './schema'

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const load = (id: string): ThemeDefinition =>
  sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, `${id}.json`), 'utf8'))).definition

const TWILIGHT = load('twilight-blend')
const AURORA = load('aurora-night')

/** matchMedia: `reduced` answers prefers-reduced-motion, `fine` the desktop pointer query. */
function media({ reduced = false, fine = true } = {}) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: (reduced && query.includes('reduced-motion')) || (fine && query.includes('pointer: fine')),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never
}

const sceneProps = (el: Element) => {
  const style = (el as HTMLElement).style
  // <html> carries the site's own --text, --accent...: a leak is a --scene-* value or a site token that reads one
  const leaked = (n: string) => n.startsWith('--scene-') || style.getPropertyValue(n).includes('var(--scene-')
  return Array.from({ length: style.length }, (_, i) => style.item(i)).filter((n) => isScopeToken(n) && leaked(n))
}

beforeEach(() => {
  localStorage.clear()
  media()
  bootThemeLayers()
  stubCanvas()
  stubIntersection()
  setHidden(false)
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
})

afterEach(() => {
  cleanup()
  Reflect.deleteProperty(HTMLElement.prototype, 'animate') // jsdom has no WAAPI; tests add it
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('SceneScope', () => {
  it('keeps every token on the scope: never on <html>, the site chrome, the admin panel or the content', () => {
    const { container } = render(
      <>
        <header id="chrome">Site</header>
        <SceneScope theme={TWILIGHT}>
          <p id="inside">Chapter</p>
        </SceneScope>
        <section id="admin">Admin</section>
      </>,
    )
    const scope = container.querySelector('[data-theme-scope]')!
    expect(sceneProps(scope).length).toBeGreaterThan(10)
    const outside = [document.documentElement, document.body, container, ...container.querySelectorAll('#chrome, #admin, #inside')]
    for (const el of outside) expect(sceneProps(el)).toEqual([])
    expect(document.documentElement.dataset.worldTheme).toBeUndefined() // the site ThemeScope is not involved
  })

  it('names its depth planes for camera-parallax: the backdrop behind, the content in front', () => {
    const { container } = render(
      <SceneScope theme={TWILIGHT}>
        <p id="inside">Chapter</p>
      </SceneScope>,
    )
    const scope = container.querySelector('[data-theme-scope]')!
    expect(scope.querySelector('[data-part="backdrop"]')!.getAttribute('aria-hidden')).toBe('true')
    expect(scope.querySelector('[data-part="content"] #inside')).not.toBeNull()
  })

  it('follows the global mode, and morphs when the theme changes', () => {
    const animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }))
    HTMLElement.prototype.animate = animate as never
    const { container, rerender } = render(<SceneScope theme={TWILIGHT} mode="light">x</SceneScope>)
    const scope = container.querySelector<HTMLElement>('[data-theme-scope]')!
    expect(scope.style.getPropertyValue('--scene-bg')).toBe(TWILIGHT.palette.light.bg)
    expect(animate).not.toHaveBeenCalled()

    rerender(<SceneScope theme={AURORA} mode="dark">x</SceneScope>)
    expect(scope.style.getPropertyValue('--scene-bg')).toBe(AURORA.palette.dark.bg)
    expect(animate).toHaveBeenCalledTimes(1)
  })

  it('under reduced motion applies at once and a CSS ambient layer holds a static frame', async () => {
    media({ reduced: true })
    const animate = vi.fn()
    HTMLElement.prototype.animate = animate as never
    const { container, rerender } = render(<SceneScope theme={TWILIGHT}>x</SceneScope>)
    rerender(<SceneScope theme={AURORA}>x</SceneScope>)
    expect(animate).not.toHaveBeenCalled()
    await waitFor(() => expect(container.querySelector('[data-ambient="aurora"] [data-still]')).not.toBeNull())
  })

  it('pauses a CSS ambient layer while the tab is hidden', async () => {
    const { container } = render(<SceneScope theme={AURORA}>x</SceneScope>)
    const layer = await waitFor(() => {
      const el = container.querySelector('[data-ambient="aurora"] > div')
      expect(el).not.toBeNull()
      return el!
    })
    expect(layer.hasAttribute('data-paused')).toBe(false)
    setHidden(true)
    await waitFor(() => expect(layer.hasAttribute('data-paused')).toBe(true))
  })

  it('puts glow-type overlays behind the content and film textures over it', () => {
    const theme = { ...TWILIGHT, overlays: [{ fx: 'grain' as const, intensity: 0.3 }, { fx: 'bloom' as const, intensity: 0.2 }] }
    const { container } = render(<SceneScope theme={theme}>x</SceneScope>)
    expect(container.querySelector('[data-fx="bloom"]')!.closest('[data-layer]')!.getAttribute('data-layer')).toBe('under')
    expect(container.querySelector('[data-fx="grain"]')!.closest('[data-layer]')!.getAttribute('data-layer')).toBe('over')
    expect(overlaysAt(theme.overlays, 'over').map((o) => o.fx)).toEqual(['grain'])
  })

  it('a portalled part of the chapter (a letter) carries its look on its own root under <body>', () => {
    render(
      <SceneScope theme={TWILIGHT} mode="dark">
        <ScenePortal>
          <p id="letter">Dear you</p>
        </ScenePortal>
      </SceneScope>,
    )
    const root = document.getElementById('letter')!.parentElement!
    expect(root.parentElement).toBe(document.body)
    expect(root.hasAttribute('data-theme-scope')).toBe(true)
    expect(root.style.getPropertyValue('--text')).toBe('var(--scene-text)')
    expect(root.style.getPropertyValue('--scene-text')).toBe(TWILIGHT.palette.dark.text)
    expect(root.style.display).toBe('contents')
    expect(sceneProps(document.body)).toEqual([])
  })

  it('outside a themed chapter a portal stays plain', () => {
    render(
      <ScenePortal>
        <p id="plain">x</p>
      </ScenePortal>,
    )
    expect(document.getElementById('plain')!.parentElement).toBe(document.body)
  })

  it('the lightbox root carries the chapter look, so its captions follow the theme', async () => {
    const slides = [{ src: '/api/media/A/full', alt: 'First coffee', title: 'First coffee', width: 400, height: 300 }]
    render(
      <SceneLookContext.Provider value={sceneLook(AURORA, 'light')}>
        <LightboxImpl slides={slides} index={0} onClose={() => {}} />
      </SceneLookContext.Provider>,
    )
    const dialog = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]')
      expect(el).not.toBeNull()
      return el!
    })
    expect(dialog.hasAttribute('data-theme-scope')).toBe(true)
    expect(dialog.style.getPropertyValue('--night-ink')).toBe('var(--scene-night-ink)')
    expect(dialog.style.getPropertyValue('--scene-night-ink')).toBe(AURORA.palette.dark.text)
    expect(dialog.style.color).toBe('') // yarl paints night-ink on its scrim; the look adds tokens only
  })
})

describe('cursor gating', () => {
  it('only a real effect on a fine pointer without reduced motion', () => {
    expect(cursorAllowed('glow', true, false)).toBe(true)
    expect(cursorAllowed('none', true, false)).toBe(false)
    expect(cursorAllowed(null, true, false)).toBe(false)
    expect(cursorAllowed('trail-hearts', false, false)).toBe(false)
    expect(cursorAllowed('magnetic', true, true)).toBe(false)
  })

  it.each([
    ['desktop', { fine: true, reduced: false }, 1],
    ['touch', { fine: false, reduced: false }, 0],
    ['reduced motion', { fine: true, reduced: true }, 0],
  ])('%s: renders %#', (_name, env, shown) => {
    media(env)
    const scope = createRef<HTMLElement>()
    const colours = { accent: '#fff', glow: '#000' }
    const { container } = render(
      <>
        <SceneCursor kind="glow" scope={scope} colours={colours} />
        <SceneCursor kind="trail-sparkles" scope={scope} colours={colours} />
      </>,
    )
    expect(container.querySelectorAll('span, canvas')).toHaveLength(shown * 2)
  })
})

describe('resolveChapterAudio', () => {
  const withSong = { ...TWILIGHT, audio: { src: '/assets/music/theme-song.mp3', volume: 0.5, loop: false } }

  it('the chapter music always wins', () => {
    expect(resolveChapterAudio('https://example.com/ours.mp3', withSong).url).toBe('https://example.com/ours.mp3')
  })

  it('the theme song plays only when the chapter has none', () => {
    const audio = resolveChapterAudio(null, withSong)
    expect(audio.url).toBe('/assets/music/theme-song.mp3')
    expect(audio.loop).toBe(false)
    expect(audio.volume).toBeCloseTo(0.35)
    expect(resolveChapterAudio(null, TWILIGHT).url).toBeNull()
    expect(resolveChapterAudio(null, null).url).toBeNull()
  })

  it('never plays an external theme song, even one stored before the same-origin rule', () => {
    const remote = { ...TWILIGHT, audio: { src: 'https://cdn.example.com/song.mp3', volume: 0.5, loop: true } }
    expect(resolveChapterAudio(null, remote).url).toBeNull()
  })

  it('while the chapter is loading nothing changes', () => {
    expect(resolveChapterAudio(undefined, withSong).url).toBeUndefined()
  })
})
