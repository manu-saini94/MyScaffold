// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CHUNK_WAIT_MS, lazyTransition } from './lazy'
import { REDUCED_MS } from './play'
import { TRANSITIONS } from './registry'
import { installFakeWaapi, type FakeWaapi } from './test-waapi'
import { LAZY_TRANSITIONS, type Transition, type TransitionContext } from './types'

const META = { id: 'page-turn', label: 'Page turn', duration: 1500, easing: 'linear' } as const

function context(over: Partial<TransitionContext> = {}): TransitionContext {
  const container = document.createElement('div')
  const from = document.createElement('div')
  const to = document.createElement('div')
  container.append(from, to)
  document.body.appendChild(container)
  return { from, to, container, fromTheme: null, toTheme: null, reducedMotion: false, durationMs: 900, easing: 'linear', ...over }
}

/** A dynamic import the test settles by hand. */
function chunk() {
  const effect = vi.fn<Transition>(async () => undefined)
  let resolveLoad!: (e: Transition) => void
  let rejectLoad!: (e: unknown) => void
  const importer = vi.fn(
    () =>
      new Promise<Transition>((res, rej) => {
        resolveLoad = res
        rejectLoad = rej
      }),
  )
  return { effect, importer, load: () => resolveLoad(effect), fail: () => rejectLoad(new TypeError('Failed to fetch dynamically imported module')) }
}

/** Lets every pending promise callback run (no timers). */
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve()
}

let waapi: FakeWaapi

beforeEach(() => {
  waapi = installFakeWaapi('auto')
})

afterEach(() => {
  vi.useRealTimers()
  waapi.restore()
  document.body.innerHTML = ''
})

describe('a lazy transition', () => {
  it('keeps its id, label and clock in the main bundle and loads nothing until asked', () => {
    const c = chunk()
    const entry = lazyTransition(META, c.importer)
    expect([entry.id, entry.label, entry.duration, entry.easing]).toEqual(['page-turn', 'Page turn', 1500, 'linear'])
    expect(c.importer).not.toHaveBeenCalled()
  })

  it('preload fetches the chunk once; the run then plays the effect itself', async () => {
    const c = chunk()
    const entry = lazyTransition(META, c.importer)
    const first = entry.preload!()
    const second = entry.preload!()
    c.load()
    await Promise.all([first, second])
    expect(c.importer).toHaveBeenCalledTimes(1)
    const ctx = context()
    await entry.run(ctx)
    expect(c.effect).toHaveBeenCalledWith(ctx)
    expect(c.importer).toHaveBeenCalledTimes(1)
  })

  it('a run without a preload waits for the chunk, then plays the effect', async () => {
    const c = chunk()
    const entry = lazyTransition(META, c.importer)
    const running = entry.run(context())
    expect(c.importer).toHaveBeenCalledTimes(1)
    c.load()
    await running
    expect(c.effect).toHaveBeenCalledTimes(1)
  })

  it('a chunk that fails to load plays the crossfade on the same clock, and the next run asks for the chunk again', async () => {
    const c = chunk()
    const entry = lazyTransition(META, c.importer)
    const ctx = context()
    const running = entry.run(ctx)
    c.fail()
    await running
    expect(c.effect).not.toHaveBeenCalled()
    expect(waapi.animations).toHaveLength(1)
    expect(waapi.animations[0]!.el).toBe(ctx.to)
    expect(waapi.animations[0]!.keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }])
    expect(waapi.animations[0]!.options).toMatchObject({ duration: 900, easing: 'linear' })

    const again = entry.run(context())
    expect(c.importer).toHaveBeenCalledTimes(2)
    c.load()
    await again
    expect(c.effect).toHaveBeenCalledTimes(1)
  })

  it('preload never rejects, even when the chunk fails', async () => {
    const c = chunk()
    const entry = lazyTransition(META, c.importer)
    const preload = entry.preload!()
    c.fail()
    await expect(preload).resolves.toBeUndefined()
  })

  it(`stops waiting after ${CHUNK_WAIT_MS} ms and plays the crossfade`, async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const c = chunk()
    const entry = lazyTransition(META, c.importer)
    const ctx = context()
    let settled = false
    const running = entry.run(ctx).then(() => (settled = true))
    await vi.advanceTimersByTimeAsync(CHUNK_WAIT_MS - 1)
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await running
    expect(c.effect).not.toHaveBeenCalled()
    expect(waapi.animations.map((a) => a.el)).toEqual([ctx.to])
  })

  it('after a preload that hit the cap, the run plays the crossfade at once and starts no second import', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const c = chunk()
    const entry = lazyTransition(META, c.importer)
    const preload = entry.preload!()
    await vi.advanceTimersByTimeAsync(CHUNK_WAIT_MS)
    await preload
    const ctx = context()
    let done = false
    void entry.run(ctx).then(() => (done = true))
    await flush()
    // no timer advanced: the run did not wait a second time
    expect(done).toBe(true)
    expect(c.importer).toHaveBeenCalledTimes(1)
    expect(c.effect).not.toHaveBeenCalled()
    expect(waapi.animations.map((a) => a.el)).toEqual([ctx.to])
    expect(waapi.animations[0]!.keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }])
  })

  it('after a failed preload the same transition fetches nothing again; the next preload retries', async () => {
    const c = chunk()
    const entry = lazyTransition(META, c.importer)
    const preload = entry.preload!()
    c.fail()
    await preload
    await entry.run(context())
    expect(c.importer).toHaveBeenCalledTimes(1)
    expect(c.effect).not.toHaveBeenCalled()

    const next = entry.preload!()
    expect(c.importer).toHaveBeenCalledTimes(2)
    c.load()
    await next
    await entry.run(context())
    expect(c.effect).toHaveBeenCalledTimes(1)
  })

  it('a new preload, while it is still waiting, undoes the "ready" of the last one: the run waits for the chunk', async () => {
    const c = chunk()
    const entry = lazyTransition(META, c.importer)
    const first = entry.preload!()
    c.fail()
    await first
    // a new transition starts loading; its run comes before the chunk arrives
    const second = entry.preload!()
    const running = entry.run(context())
    c.load()
    await Promise.all([second, running])
    expect(c.effect).toHaveBeenCalledTimes(1)
    expect(waapi.animations).toEqual([])
  })

  it('a preload counts for one run only: a later run without a preload asks for the chunk itself', async () => {
    const c = chunk()
    const entry = lazyTransition(META, c.importer)
    const preload = entry.preload!()
    c.fail()
    await preload
    await entry.run(context())
    expect(c.importer).toHaveBeenCalledTimes(1)
    const later = entry.run(context())
    expect(c.importer).toHaveBeenCalledTimes(2)
    c.load()
    await later
    expect(c.effect).toHaveBeenCalledTimes(1)
  })

  it('an older preload ending late does not count for a newer one', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const c = chunk()
    const entry = lazyTransition(META, c.importer)
    void entry.preload!()
    await vi.advanceTimersByTimeAsync(CHUNK_WAIT_MS - 100)
    const newer = entry.preload!()
    // the first preload's cap passes; the newer one is still waiting for the same import
    await vi.advanceTimersByTimeAsync(100)
    let done = false
    void entry.run(context()).then(() => (done = true))
    c.load()
    await newer
    await flush()
    expect(done).toBe(true)
    expect(c.effect).toHaveBeenCalledTimes(1)
  })

  it('under reduced motion is the short crossfade and never loads the chunk', async () => {
    const c = chunk()
    const entry = lazyTransition(META, c.importer)
    const ctx = context({ reducedMotion: true })
    await entry.run(ctx)
    expect(c.importer).not.toHaveBeenCalled()
    expect(waapi.animations).toHaveLength(1)
    expect(waapi.animations[0]!.options.duration).toBe(REDUCED_MS)
  })

  it('an abort while the chunk loads ends the run at once: no effect, no animation', async () => {
    // the cap's timer never fires here: only the abort can end the wait
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const c = chunk()
    const entry = lazyTransition(META, c.importer)
    const controller = new AbortController()
    let done = false
    const running = entry.run(context({ signal: controller.signal })).then(() => (done = true))
    controller.abort()
    await flush()
    expect(done).toBe(true)
    await running
    c.load()
    await Promise.resolve()
    expect(c.effect).not.toHaveBeenCalled()
    expect(waapi.animations).toEqual([])
  })
})

describe('the registry', () => {
  it.each(LAZY_TRANSITIONS)('%s is a lazy entry whose chunk loads and runs', async (id) => {
    const entry = TRANSITIONS[id]
    expect(entry.id).toBe(id)
    expect(entry.preload).toBeTypeOf('function')
    await entry.preload!()
    await expect(entry.run(context({ durationMs: 20 }))).resolves.toBeUndefined()
  })

  it('the eleven built-in effects stay in the main bundle (no preload)', () => {
    const eager = Object.values(TRANSITIONS).filter((e) => !(LAZY_TRANSITIONS as readonly string[]).includes(e.id))
    expect(eager).toHaveLength(11)
    expect(eager.filter((e) => e.preload)).toEqual([])
  })

  it('no app file imports a lazy effect statically: registry.ts loads each with a dynamic import only', () => {
    const files: Record<string, string> = { 'particle-dissolve': 'particleDissolve', 'camera-parallax': 'cameraParallax', 'svg-morph': 'svgMorph', 'page-turn': 'pageTurn', 'magnetic-cursor': 'magneticCursor' }
    const src = resolve(process.cwd(), 'src')
    const appFiles = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
        const path = join(dir, d.name)
        if (d.isDirectory()) return appFiles(path)
        return /\.(ts|tsx)$/.test(d.name) && !/\.test\.tsx?$/.test(d.name) && !d.name.startsWith('test-') ? [path] : []
      })
    const registry = readFileSync(resolve(src, 'features/worlds/transitions/registry.ts'), 'utf8')
    for (const id of LAZY_TRANSITIONS) {
      const file = files[id]!
      expect(registry, id).toContain(`import('./${file}')`)
      const statics = appFiles(src).filter((path) => new RegExp(`from '[./]*(?:[\\w/]*/)?${file}'`).test(readFileSync(path, 'utf8')))
      expect(statics, id).toEqual([])
    }
  })
})
