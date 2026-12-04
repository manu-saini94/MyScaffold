// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor } from '@testing-library/react'
import { MotionGlobalConfig } from 'motion/react'
import { resetServerClock } from '../../services/serverClock'
import { stubCanvas } from '../scenes/ambient/test-canvas'
import { sceneThemeSchema, type SceneTheme } from '../scenes/theme/schema'
import { installDomStubs, json, lockedWorld, openWorld, renderWorldAt, stubFetch } from './test-support'

vi.mock('../../worlds/PolaroidTable/index', async () => ({
  default: (await import('../../worlds/_placeholder/PlaceholderLayout')).PlaceholderLayout,
}))

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const theme = (id: string): SceneTheme => sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, `${id}.json`), 'utf8')))
const SONG = '/assets/music/theme-song.mp3'

let play: ReturnType<typeof vi.fn>
const scope = () => document.querySelector<HTMLElement>('[data-theme-scope]')
const playedSources = () => (play.mock.contexts as HTMLAudioElement[]).map((a) => new URL(a.src).pathname)

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true
})
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false
})
beforeEach(() => {
  localStorage.clear()
  installDomStubs()
  stubCanvas()
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  play = vi.fn(() => Promise.resolve())
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play as never)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  resetServerClock()
})

describe('WorldRoute with a scene theme', () => {
  it('renders the chapter inside a theme scope carrying the theme tokens', async () => {
    stubFetch(() => json(openWorld({ sceneTheme: theme('golden-hour') })))
    renderWorldAt('/world/our-firsts')
    await screen.findByText('It started with coffee.')
    expect(scope()).not.toBeNull()
    expect(scope()!.style.getPropertyValue('--scene-accent')).not.toBe('')
    expect(scope()!.contains(screen.getByText('It started with coffee.'))).toBe(true)
    // the frame and the bar are outside: the site chrome keeps its own tokens
    expect(scope()!.contains(screen.getByRole('link', { name: 'All chapters' }))).toBe(false)
  })

  it('a null theme keeps today’s look (no scope at all)', async () => {
    stubFetch(() => json(openWorld({ sceneTheme: null })))
    renderWorldAt('/world/our-firsts')
    await screen.findByText('It started with coffee.')
    expect(scope()).toBeNull()
  })

  it('a theme that does not parse is ignored, never applied', async () => {
    const bad = theme('golden-hour')
    const broken = { ...bad, definition: { ...bad.definition, palette: { ...bad.definition.palette, dark: { ...bad.definition.palette.dark, bg: 'url(x)' } } } }
    stubFetch(() => json(openWorld({ sceneTheme: broken })))
    renderWorldAt('/world/our-firsts')
    await screen.findByText('It started with coffee.')
    expect(scope()).toBeNull()
  })

  it('a locked chapter shows its look around the teaser', async () => {
    stubFetch(() => json(lockedWorld({ sceneTheme: { definition: theme('winter-snowfall').definition } })))
    renderWorldAt('/world/our-forever')
    await waitFor(() => expect(scope()).not.toBeNull())
  })

  it('plays the theme song only when the chapter has no music of its own', async () => {
    const withSong = theme('golden-hour')
    withSong.definition.audio = { src: SONG, volume: 0.5, loop: true }
    stubFetch(() => json(openWorld({ musicUrl: null, sceneTheme: withSong })))
    renderWorldAt('/world/our-firsts')
    await waitFor(() => expect(playedSources()).toEqual([SONG]))
  })

  it('the chapter music wins over the theme song', async () => {
    const withSong = theme('golden-hour')
    withSong.definition.audio = { src: SONG, volume: 0.5, loop: true }
    stubFetch(() => json(openWorld({ musicUrl: '/assets/music/our-own.mp3', sceneTheme: withSong })))
    renderWorldAt('/world/our-firsts')
    await waitFor(() => expect(playedSources()).toEqual(['/assets/music/our-own.mp3']))
  })
})
