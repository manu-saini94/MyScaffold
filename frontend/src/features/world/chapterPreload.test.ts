// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import sessionReducer from '../session/sessionSlice'
import { api } from '../../services/api'
import { mediaUrl } from '../../services/media'
import { CHAPTER_PRELOAD_COUNT, makeChapterPreload } from './chapterPreload'
import { json, lockedWorld, moment, openWorld, problem, stubFetch } from './test-support'

const store = () =>
  configureStore({
    reducer: { session: sessionReducer, [api.reducerPath]: api.reducer },
    middleware: (gd) => gd().concat(api.middleware),
  })

let decoded: string[]
let decodeResult: () => Promise<void>

beforeEach(() => {
  decoded = []
  decodeResult = () => Promise.resolve()
  vi.stubGlobal(
    'Image',
    class {
      decoding = ''
      src = ''
      sizes = ''
      srcset = ''
      decode() {
        decoded.push(this.src)
        return decodeResult()
      }
    },
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('makeChapterPreload', () => {
  it("decodes the next chapter's first 5 photos (medium) and returns what the stage needs", async () => {
    const moments = [1, 2, 3, 4, 5, 6, 7].map(moment)
    stubFetch(() => json(openWorld({ moments, transitionIn: 'shutter', transitionMs: 1800, transitionEasing: 'back-out' })))
    const info = await makeChapterPreload(store().dispatch)('our-firsts', new AbortController().signal)
    expect(CHAPTER_PRELOAD_COUNT).toBe(5)
    expect(decoded).toEqual(moments.slice(0, 5).map((m) => mediaUrl(m.media.mediaId, 'medium')))
    expect(info).toEqual({ title: 'Our Firsts', theme: null, transitionIn: 'shutter', transitionMs: 1800, transitionEasing: 'back-out' })
  })

  it('a locked chapter decodes nothing but still names its title and transition', async () => {
    stubFetch(() => json(lockedWorld({ transitionIn: 'film-burn' })))
    const info = await makeChapterPreload(store().dispatch)('our-forever', new AbortController().signal)
    expect(decoded).toEqual([])
    expect(info).toEqual({ title: 'Our Forever', theme: null, transitionIn: 'film-burn', transitionMs: null, transitionEasing: null })
  })

  it('a chapter that does not load resolves null (the stage crossfades)', async () => {
    stubFetch(() => problem(500))
    await expect(makeChapterPreload(store().dispatch)('our-firsts', new AbortController().signal)).resolves.toBeNull()
  })

  it('a superseded preload stops: its request is aborted, no photo is decoded, and it resolves null at once', async () => {
    let answer!: (r: Response) => void
    const calls = stubFetch(() => new Promise<Response>((res) => (answer = res)))
    const controller = new AbortController()
    const loading = makeChapterPreload(store().dispatch)('our-firsts', controller.signal)
    await vi.waitFor(() => expect(calls).toEqual(['/api/worlds/our-firsts']))
    const request = (fetch as unknown as { mock: { calls: [Request][] } }).mock.calls[0]![0]
    controller.abort()
    await expect(loading).resolves.toBeNull()
    expect(request.signal.aborted).toBe(true)
    answer(json(openWorld({ moments: [1, 2, 3].map(moment) })))
    await new Promise((r) => setTimeout(r, 20))
    expect(decoded).toEqual([])
  })

  it("the current chapter's load only lets go when superseded: the view's shared request is never aborted", async () => {
    let answer!: (r: Response) => void
    const calls = stubFetch(() => new Promise<Response>((res) => (answer = res)))
    const controller = new AbortController()
    const loading = makeChapterPreload(store().dispatch)('our-firsts', controller.signal, 'current')
    await vi.waitFor(() => expect(calls).toEqual(['/api/worlds/our-firsts']))
    const request = (fetch as unknown as { mock: { calls: [Request][] } }).mock.calls[0]![0]
    controller.abort()
    await expect(loading).resolves.toBeNull()
    expect(request.signal.aborted).toBe(false)
    answer(json(openWorld()))
  })

  it('an already aborted preload asks for nothing', async () => {
    const calls = stubFetch(() => json(openWorld()))
    const controller = new AbortController()
    controller.abort()
    await expect(makeChapterPreload(store().dispatch)('our-firsts', controller.signal)).resolves.toBeNull()
    expect(calls).toEqual([])
    expect(decoded).toEqual([])
  })

  it('aborting while the photos decode stops waiting for them', async () => {
    decodeResult = () => new Promise<void>(() => undefined)
    stubFetch(() => json(openWorld()))
    const controller = new AbortController()
    const loading = makeChapterPreload(store().dispatch)('our-firsts', controller.signal)
    await vi.waitFor(() => expect(decoded.length).toBeGreaterThan(0))
    controller.abort()
    await expect(loading).resolves.toBeNull()
  })

  it('a slow photo never holds the stage past the cap, and the chapter is still described', async () => {
    decodeResult = () => new Promise<void>(() => undefined)
    stubFetch(() => json(openWorld()))
    const started = performance.now()
    const info = await makeChapterPreload(store().dispatch, 60)('our-firsts', new AbortController().signal)
    expect(performance.now() - started).toBeLessThan(1000)
    expect(info?.title).toBe('Our Firsts')
  })
})
