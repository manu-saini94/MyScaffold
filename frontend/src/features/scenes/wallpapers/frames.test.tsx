// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { contrastRatio } from '../../../styles/contrast'
import { bootThemeLayers } from '../../../themes/layers'
import { SITE_TOKENS } from '../../../themes/siteTokens'
import { buildTestWorld } from '../../admin/testMode/buildTestWorld'
import { parseKeptChapter } from '../../admin/testMode/keptDrafts'
import { sectionOfField } from '../../admin/chapterSections'
import { draftFromWorld, EMPTY_DRAFT, sameSavedChapter, toWorldRequest } from '../../admin/worldForm'
import type { AdminWorld } from '../../admin/types'
import { ChapterScope } from '../../world/ChapterScope'
import { setHidden, stubCanvas, stubIntersection } from '../ambient/test-canvas'
import { previewTheme } from '../preview/ChapterSample'
import { createSlotPool } from '../preview/liveSlots'
import { contrastReport } from '../theme/contrastReport'
import { SceneScope } from '../theme/SceneScope'
import { sceneThemeSchema, themeDefinitionSchema, type ThemeDefinition } from '../theme/schema'
import { WALLPAPER_IDS, WALLPAPERS } from './catalog'
import { chapterLook } from './chapterTheme'
import { FramePicker } from './FramePicker'
import { rememberVideoTones } from './videos'

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const load = (id: string): ThemeDefinition =>
  sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, `${id}.json`), 'utf8'))).definition
const AURORA = load('aurora-night')
const ID = '01JD3X5W8E2R7T9Y4V6H0Q1P2F'
const VIDEO = `video:${ID}` as const
const FRAMED: ThemeDefinition = { ...AURORA, frame: 'lotus-pond' }

function media({ reduced = false, coarse = false } = {}) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: (reduced && query.includes('reduced-motion')) || (coarse && query.includes('coarse')),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never
}

beforeEach(() => {
  localStorage.clear()
  media()
  bootThemeLayers()
  stubCanvas()
  stubIntersection()
  setHidden(false)
  Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 8 })
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve())
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const frameLayer = (c: ParentNode) => c.querySelector<HTMLElement>('[data-frame-layer]')
const borders = (c: ParentNode) => c.querySelectorAll('[data-wallpaper-frame]')
/** a comes before b in the document: same stacking level, so b paints above a. */
const under = (a: Node, b: Node) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

describe('the theme schema', () => {
  it('takes one of the drawn borders, or none', () => {
    for (const frame of [...WALLPAPER_IDS, null, undefined]) {
      expect(themeDefinitionSchema.safeParse({ ...AURORA, frame }).success, String(frame)).toBe(true)
    }
    for (const frame of [VIDEO, 'tulip-field', 'url(x)', '', 3]) {
      expect(themeDefinitionSchema.safeParse({ ...AURORA, frame }).success, String(frame)).toBe(false)
    }
  })
})

describe('which frame a chapter wears', () => {
  it("is the chapter's own over the theme's, else the theme's", () => {
    const theme = { definition: FRAMED }
    expect(chapterLook(theme, null, 'rose-garden').theme?.frame).toBe('rose-garden')
    expect(chapterLook(theme, null, null).theme?.frame).toBe('lotus-pond')
    expect(chapterLook(theme, VIDEO, null).theme?.frame).toBe('lotus-pond')
    expect(chapterLook(theme, null, 'tulip-field').theme?.frame).toBe('lotus-pond')
  })

  it('works without a theme, with or without a wallpaper', () => {
    expect(chapterLook(null, null, 'rose-garden')).toEqual({ theme: null, plainWallpaper: null, plainFrame: 'rose-garden' })
    expect(chapterLook(null, VIDEO, 'rose-garden')).toEqual({ theme: null, plainWallpaper: VIDEO, plainFrame: 'rose-garden' })
    expect(chapterLook(null, null, VIDEO).plainFrame).toBeNull()
  })

  it('a preview wears it too', () => {
    const scene = { theme: FRAMED, layout: null, wallpaper: null }
    expect(previewTheme(scene)?.frame).toBe('lotus-pond')
    expect(previewTheme({ ...scene, frame: 'winter-rose' })?.frame).toBe('winter-rose')
  })
})

describe('the layers', () => {
  it('a themed chapter without a frame is unchanged', async () => {
    const { container } = render(
      <SceneScope theme={AURORA} mode="dark">
        <p>words</p>
      </SceneScope>,
    )
    expect(frameLayer(container)).toBeNull()
    cleanup()
    const live: ThemeDefinition = { ...AURORA, background: { type: 'live', value: { light: 'rose-garden', dark: 'rose-garden' } } }
    const drawn = render(
      <SceneScope theme={live} mode="dark">
        <p>words</p>
      </SceneScope>,
    )
    await waitFor(() => expect(borders(drawn.container)).toHaveLength(1))
    expect(frameLayer(drawn.container)).toBeNull()
  })

  it('a frame alone sits above the background and below the content, with nothing falling from it', async () => {
    const quiet: ThemeDefinition = { ...FRAMED, ambient: { ...FRAMED.ambient, layer: 'none' } }
    const { container } = render(
      <SceneScope theme={quiet} mode="light">
        <p>words</p>
      </SceneScope>,
    )
    const frame = frameLayer(container)!
    expect(frame.dataset.frameLayer).toBe('lotus-pond')
    expect(frame.getAttribute('aria-hidden')).toBe('true')
    expect(under(frame, container.querySelector('[data-part="content"]')!)).toBe(true)
    await waitFor(() => expect(borders(frame)).toHaveLength(1))
    expect(container.querySelector('canvas')).toBeNull()
  })

  it('over a video: video, then frame, then content, and no falling particles', async () => {
    const { container } = render(
      <ChapterScope look={chapterLook({ definition: FRAMED }, VIDEO, null)} mode="light">
        <p>words</p>
      </ChapterScope>,
    )
    const video = container.querySelector('video')!
    const frame = frameLayer(container)!
    expect(under(video, frame)).toBe(true)
    expect(under(frame, container.querySelector('[data-part="content"]')!)).toBe(true)
    await waitFor(() => expect(borders(frame)).toHaveLength(1))
    expect(container.querySelector('canvas')).toBeNull()
  })

  it("over a drawn wallpaper the chosen frame replaces its own border and keeps its falling layer", async () => {
    const { container } = render(
      <ChapterScope look={chapterLook({ definition: FRAMED }, 'rose-garden', null)} mode="light">
        <p>words</p>
      </ChapterScope>,
    )
    const wallpaper = container.querySelector('[data-wallpaper="rose-garden"]')!
    await waitFor(() => expect(wallpaper.querySelector('canvas')).not.toBeNull())
    await waitFor(() => expect(borders(frameLayer(container)!)).toHaveLength(1))
    expect(borders(wallpaper)).toHaveLength(0)
    expect(borders(container)).toHaveLength(1)
  })

  it('a plain chapter draws a frame with no wallpaper, and over a video', async () => {
    const alone = render(
      <ChapterScope look={chapterLook(null, null, 'winter-rose')}>
        <p>words</p>
      </ChapterScope>,
    )
    expect(alone.container.querySelector('[data-part="wallpaper"]')).toBeNull()
    await waitFor(() => expect(borders(frameLayer(alone.container)!)).toHaveLength(1))
    cleanup()
    const both = render(
      <ChapterScope look={chapterLook(null, VIDEO, 'winter-rose')}>
        <p>words</p>
      </ChapterScope>,
    )
    expect(under(both.container.querySelector('video')!, frameLayer(both.container)!)).toBe(true)
  })
})

describe('low power and reduced motion', () => {
  const draw = () =>
    render(
      <ChapterScope look={chapterLook(null, VIDEO, 'lotus-pond')}>
        <p>words</p>
      </ChapterScope>,
    )

  it('the frame may sway on a capable device', () => {
    expect(frameLayer(draw().container)!.dataset.still).toBeUndefined()
  })

  it('reduced motion holds the frame still and shows only the poster', () => {
    media({ reduced: true })
    const { container } = draw()
    expect(frameLayer(container)!.dataset.still).toBe('')
    expect(container.querySelector('video')).toBeNull()
  })

  it('a phone or a slow device holds the frame still and shows only the poster', () => {
    media({ coarse: true })
    const { container } = draw()
    expect(frameLayer(container)!.dataset.still).toBe('')
    expect(container.querySelector('video')).toBeNull()
  })

  it('pauses in a hidden tab', () => {
    setHidden(true)
    expect(frameLayer(draw().container)!.dataset.paused).toBe('')
  })
})

describe('contrast with and without the frame and the video', () => {
  it('a frame changes no text colour, in light or dark, drawn background or video', () => {
    rememberVideoTones([{ id: ID, tones: ['#000000', '#808080', '#ffffff'] }])
    for (const theme of [AURORA, chapterLook({ definition: AURORA }, VIDEO, null).theme!]) {
      expect(contrastReport({ ...theme, frame: 'golden-marigold' })).toEqual(contrastReport(theme))
    }
  })

  // the world bar's controls sit on their own glass, so what lies behind (a frame's ink, any video) is bounded
  it.each(['light', 'dark'] as const)('the chapter chrome reads on its glass over anything, in %s', (mode) => {
    const tokens = SITE_TOKENS[mode].tokens
    const [r, g, b, a] = tokens['surface-glass'].match(/[\d.]+/g)!.map(Number) as [number, number, number, number]
    for (const behind of [0, 255]) {
      const seen = [r, g, b].map((c) => Math.round(c * a + behind * (1 - a)).toString(16).padStart(2, '0'))
      expect(contrastRatio(tokens.text, `#${seen.join('')}`), `over ${behind}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('FramePicker', () => {
  it('offers none and the fifteen borders as thumbnails in one radio group', async () => {
    // no observer: every tile counts as near and on screen
    vi.stubGlobal('IntersectionObserver', undefined)
    const onChange = vi.fn()
    const { container } = render(<FramePicker label="Frame" mode="light" value="" noneLabel="None" onChange={onChange} pool={createSlotPool(2)} />)
    expect(screen.getAllByRole('radio')).toHaveLength(16)
    expect((screen.getByRole('radio', { name: 'None' }) as HTMLInputElement).checked).toBe(true)
    await waitFor(() => expect(container.querySelectorAll('[data-frame-layer]').length).toBe(WALLPAPER_IDS.length))
    expect(container.querySelectorAll('[data-frame-layer]:not([data-still])').length).toBeLessThanOrEqual(2)
    expect(container.querySelector('canvas')).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: WALLPAPERS['lotus-pond'].label }))
    expect(onChange).toHaveBeenLastCalledWith('lotus-pond')
  })
})

describe('the frame in the chapter form and the full-screen test', () => {
  const world = { slug: 's', title: 'T', layout: 'POLAROID_TABLE', published: true, unlockAt: null, frame: 'lotus-pond' } as unknown as AdminWorld

  it('is read, sent, cleared with null and counted as unsaved', () => {
    const draft = draftFromWorld(world)
    expect(draft.frame).toBe('lotus-pond')
    expect(toWorldRequest(draft).frame).toBe('lotus-pond')
    expect(toWorldRequest({ ...draft, frame: '' }).frame).toBeNull()
    expect(sameSavedChapter(draft, { ...draft, frame: '' })).toBe(false)
    expect(draftFromWorld({ ...world, frame: 'x' as never }).frame).toBe('')
    expect(sectionOfField('frame')).toBe('look')
  })

  it('reaches the test chapter and survives the tab session', () => {
    const draft = { ...EMPTY_DRAFT, frame: 'lotus-pond' as const }
    expect(buildTestWorld({ draft, moments: [], theme: null, layout: null }).frame).toBe('lotus-pond')
    expect(buildTestWorld({ draft: EMPTY_DRAFT, moments: [], theme: null, layout: null }).frame).toBeNull()
    expect(parseKeptChapter(JSON.parse(JSON.stringify(draft)))?.frame).toBe('lotus-pond')
  })
})
