// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { bootThemeLayers } from '../../../themes/layers'
import { sectionOfField } from '../../admin/chapterSections'
import { buildTestWorld } from '../../admin/testMode/buildTestWorld'
import { parseKeptChapter } from '../../admin/testMode/keptDrafts'
import type { AdminWorld } from '../../admin/types'
import { draftFromWorld, EMPTY_DRAFT, sameDraft, sameSavedChapter, toWorldRequest } from '../../admin/worldForm'
import { ChapterScope } from '../../world/ChapterScope'
import { setHidden, stubCanvas, stubIntersection } from '../ambient/test-canvas'
import { previewTheme } from '../preview/ChapterSample'
import { createSlotPool } from '../preview/liveSlots'
import { sceneThemeSchema, themeDefinitionSchema, type ThemeDefinition } from '../theme/schema'
import { chapterLook } from './chapterTheme'
import { FramePicker } from './FramePicker'

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const load = (id: string): ThemeDefinition =>
  sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, `${id}.json`), 'utf8'))).definition
const AURORA = load('aurora-night')
const FRAMED: ThemeDefinition = { ...AURORA, frame: 'lotus-pond' }
const FALLING: ThemeDefinition = { ...AURORA, videoParticles: true }
const SNOWING: ThemeDefinition = { ...load('winter-snowfall'), videoParticles: true }
const VIDEO = 'video:01JD3X5W8E2R7T9Y4V6H0Q1P2F' as const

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

const draw = (look: ReturnType<typeof chapterLook>) =>
  render(
    <ChapterScope look={look} mode="light">
      <p>words</p>
    </ChapterScope>,
  )
const particles = (c: ParentNode) => c.querySelector('[data-video-particles]')
const preset = (c: ParentNode) => particles(c)?.querySelector('canvas')?.getAttribute('data-preset')

const world = (extra: Partial<AdminWorld>) =>
  ({ title: 'T', slug: 't', layout: 'POLAROID_TABLE', published: true, unlockAt: null, ...extra }) as AdminWorld

describe('a chapter with no frame', () => {
  it("takes the theme's frame off, which saying nothing keeps", () => {
    expect(chapterLook({ definition: FRAMED }, null, null).theme?.frame).toBe('lotus-pond')
    expect(chapterLook({ definition: FRAMED }, null, 'none').theme?.frame).toBeUndefined()
    expect(chapterLook(null, null, 'none').plainFrame).toBeNull()
    const scene = { theme: FRAMED, layout: null }
    expect(previewTheme({ ...scene, frame: 'none' })?.frame).toBeUndefined()
  })

  it('draws no frame layer', async () => {
    const { container } = draw(chapterLook({ definition: FRAMED }, VIDEO, 'none'))
    expect(container.querySelector('[data-frame-layer]')).toBeNull()
  })

  it('is a word a theme does not have', () => {
    expect(themeDefinitionSchema.safeParse({ ...AURORA, frame: 'none' }).success).toBe(false)
  })

  it('is its own tile in the picker, beside the unset one', () => {
    const onChange = vi.fn()
    render(<FramePicker label="Frame" mode="light" value="" noneLabel="Use the theme's" offLabel="No frame" onChange={onChange} pool={createSlotPool(0)} />)
    expect(screen.getByRole<HTMLInputElement>('radio', { name: "Use the theme's" }).checked).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: 'No frame' }))
    expect(onChange).toHaveBeenCalledWith('none')
  })

  it('is kept by the form, the request, the test and the kept draft', () => {
    const draft = draftFromWorld(world({ frame: 'none' }))
    expect(draft.frame).toBe('none')
    expect(toWorldRequest(draft).frame).toBe('none')
    expect(sameSavedChapter(draft, { ...draft, frame: '' })).toBe(false)
    expect(buildTestWorld({ draft, moments: [], theme: null, layout: null }).frame).toBe('none')
    expect(parseKeptChapter(JSON.parse(JSON.stringify(draft)))?.frame).toBe('none')
  })
})

describe('particles over a video', () => {
  it('are off unless the theme or the chapter turns them on', () => {
    expect(chapterLook({ definition: AURORA }, VIDEO, null).theme?.videoParticles).toBeFalsy()
    expect(chapterLook({ definition: FALLING }, VIDEO, null, null).theme?.videoParticles).toBe(true)
    expect(chapterLook({ definition: FALLING }, VIDEO, null, false).theme?.videoParticles).toBe(false)
    expect(chapterLook({ definition: AURORA }, VIDEO, null, true).theme?.videoParticles).toBe(true)
    expect(chapterLook(null, VIDEO, null).plainParticles).toBeFalsy()
    expect(chapterLook(null, VIDEO, null, true).plainParticles).toBe(true)
    expect(previewTheme({ theme: FALLING, layout: null, videoParticles: false })?.videoParticles).toBe(false)
  })

  it('draw nothing when off', () => {
    const { container } = draw(chapterLook({ definition: AURORA }, VIDEO, null))
    expect(particles(container)).toBeNull()
    expect(container.querySelector('canvas')).toBeNull()
  })

  it("fall over the video: the theme's own particles", async () => {
    const { container } = draw(chapterLook({ definition: SNOWING }, VIDEO, null))
    await waitFor(() => expect(preset(container)).toBe('snow'))
    const video = container.querySelector('video')!
    expect(video.compareDocumentPosition(particles(container)!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('are rose petals where the theme has no particle layer, and on a plain chapter', async () => {
    const themed = draw(chapterLook({ definition: FALLING }, VIDEO, null))
    await waitFor(() => expect(preset(themed.container)).toBe('curledPetals'))
    cleanup()
    const plain = draw(chapterLook(null, VIDEO, null, true))
    await waitFor(() => expect(preset(plain.container)).toBe('curledPetals'))
  })

  it('never add a layer to a drawn wallpaper', async () => {
    const { container } = draw(chapterLook({ definition: FALLING }, 'rose-garden', null))
    await waitFor(() => expect(container.querySelector('canvas')).not.toBeNull())
    expect(particles(container)).toBeNull()
  })

  it.each([
    ['reduced motion', { reduced: true }],
    ['a phone', { coarse: true }],
  ])('are suppressed under %s', async (_name, device) => {
    media(device)
    const { container } = draw(chapterLook({ definition: SNOWING }, VIDEO, null))
    // the layer is a lazy chunk: let it arrive before saying it drew nothing
    await import('./VideoParticles')
    await new Promise((done) => setTimeout(done, 0))
    expect(container.querySelector('canvas')).toBeNull()
  })

  it('are kept by the form, the request, the test and the kept draft', () => {
    for (const [stored, field] of [[true, 'on'], [false, 'off'], [null, '']] as const) {
      const draft = draftFromWorld(world({ videoParticles: stored }))
      expect(draft.videoParticles).toBe(field)
      expect(toWorldRequest(draft).videoParticles).toBe(stored)
      expect(buildTestWorld({ draft, moments: [], theme: null, layout: null }).videoParticles).toBe(stored)
      expect(parseKeptChapter(JSON.parse(JSON.stringify(draft)))?.videoParticles).toBe(field)
    }
    expect(sameDraft(EMPTY_DRAFT, { ...EMPTY_DRAFT, videoParticles: 'off' })).toBe(false)
    expect(sectionOfField('videoParticles')).toBe('look')
  })
})
