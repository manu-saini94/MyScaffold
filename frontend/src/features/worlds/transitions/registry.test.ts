// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { GLYPH_EM, lettersSize } from './letterReveal'
import { portalGeometry } from './portal'
import { lightEffects, REDUCED_MS } from './play'
import { isTransitionId, resolveTransition, TRANSITIONS } from './registry'
import { endOf, installFakeWaapi, type FakeWaapi } from './test-waapi'
import { TRANSITION_IDS, type TransitionContext } from './types'

const EASING = 'cubic-bezier(0.2, 0.7, 0.1, 1)'
const DURATION = 1000

/** A journey layer: the Phase 1 world scene shape, with its paint, wash, ambient and content parts. */
function journeyLayer(container: HTMLElement, bg: string) {
  const el = document.createElement('section')
  el.style.setProperty('--bg', bg)
  el.style.setProperty('--bg-2', bg)
  for (const part of ['paint', 'wash', 'ambient', 'content']) {
    const p = document.createElement('div')
    p.dataset.part = part
    el.appendChild(p)
  }
  container.appendChild(el)
  return el
}

/** A chapter layer: a theme scope with a heading, as SceneStage mounts it. */
function chapterLayer(container: HTMLElement, title: string) {
  const el = document.createElement('div')
  el.dataset.sceneLayer = ''
  el.innerHTML = `<div data-theme-scope=""><h1>${title}</h1></div>`
  container.appendChild(el)
  return el
}

function context(shape: 'journey' | 'chapter', over: Partial<TransitionContext> = {}): TransitionContext {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const from = shape === 'journey' ? journeyLayer(container, '#000000') : chapterLayer(container, 'Before')
  const to = shape === 'journey' ? journeyLayer(container, '#ffffff') : chapterLayer(container, 'Our Firsts')
  return { from, to, container, fromTheme: null, toTheme: null, reducedMotion: false, durationMs: DURATION, easing: EASING, title: 'Our Firsts', ...over }
}

let waapi: FakeWaapi | null = null

/** The journey color-morph tweens on rAF: on fake rAF and clock, a run is driven to its end deterministically. */
function useFakeFrames() {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
}
async function toEnd(running: Promise<void>, ms = DURATION): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms + 50)
  await running
}

// the lazy effects' chunks, loaded once up front: every contract test below then runs them as the stage does
beforeAll(async () => {
  await Promise.all(Object.values(TRANSITIONS).map((entry) => entry.preload?.()))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  waapi?.restore()
  waapi = null
  document.body.innerHTML = ''
})

describe('transition registry', () => {
  it.each(TRANSITION_IDS)('%s resolves to its own entry', (id) => {
    expect(isTransitionId(id)).toBe(true)
    const entry = resolveTransition(id, false)
    expect(entry).toBe(TRANSITIONS[id])
    expect(entry.id).toBe(id)
    expect(entry.duration).toBeGreaterThanOrEqual(100)
    expect(entry.duration).toBeLessThanOrEqual(6000)
    expect(entry.easing.length).toBeGreaterThan(0)
  })

  it.each(TRANSITION_IDS)('%s becomes the crossfade under reduced motion', (id) => {
    expect(resolveTransition(id, true).id).toBe('crossfade')
  })

  it('falls back to the crossfade for an unknown id', () => {
    for (const id of ['wormhole', 'page turn', 'Particle-Dissolve', '']) {
      expect(isTransitionId(id)).toBe(false)
      expect(resolveTransition(id, false).id).toBe('crossfade')
    }
  })

  it.each(TRANSITION_IDS)('%s settles without Web Animations and leaves no extra element behind', async (id) => {
    const ctx = context('chapter', { durationMs: 20 })
    const before = ctx.container.childElementCount
    await expect(TRANSITIONS[id].run(ctx)).resolves.toBeUndefined()
    expect(ctx.container.childElementCount).toBe(before)
  })

  it('color-morph ends with the journey stage painted in the next world colours', async () => {
    useFakeFrames()
    const ctx = context('journey', { durationMs: 20 })
    await toEnd(TRANSITIONS['color-morph'].run(ctx), 20)
    expect(ctx.container.style.getPropertyValue('--bg')).toBe('#ffffff')
  })
})

describe.each(['chapter', 'journey'] as const)('every transition on a %s stage', (shape) => {
  beforeEach(() => {
    useFakeFrames()
    waapi = installFakeWaapi('auto')
  })

  it.each(TRANSITION_IDS)('%s animates on the given clock, removes what it added and leaves `to` at rest', async (id) => {
    const ctx = context(shape)
    const toStyle = ctx.to.getAttribute('style')
    const children = [...ctx.container.children]
    await toEnd(TRANSITIONS[id].run(ctx))

    const animations = waapi!.animations
    expect(animations.length).toBeGreaterThan(0)
    // every animation runs on the chosen easing, and the last one ends exactly at durationMs
    expect(animations.filter((a) => a.options.easing !== EASING)).toEqual([])
    expect(Math.max(...animations.map(endOf))).toBe(DURATION)
    // the next scene is part of the effect, and every animation on it is dropped at the end (fill: both never sticks)
    const onTo = animations.filter((a) => ctx.to.contains(a.el))
    expect(onTo.length).toBeGreaterThan(0)
    expect(onTo.map((a) => a.state)).toEqual(onTo.map(() => 'cancelled'))
    expect(ctx.to.getAttribute('style')).toBe(toStyle)
    // nothing the effect added survives
    expect([...ctx.container.children]).toEqual(children)
    expect(document.querySelectorAll('[data-transition-fx]')).toHaveLength(0)
  })

  it.each(TRANSITION_IDS)('%s under reduced motion is the short crossfade on `to` only', async (id) => {
    const ctx = context(shape, { reducedMotion: true })
    await toEnd(TRANSITIONS[id].run(ctx))
    const animations = waapi!.animations
    expect(animations).toHaveLength(1)
    expect(animations[0]!.el).toBe(ctx.to)
    expect(animations[0]!.options.duration).toBe(REDUCED_MS)
    expect(animations[0]!.keyframes).toEqual([{ opacity: 0 }, { opacity: 1 }])
    expect(animations[0]!.state).toBe('cancelled')
  })
})

describe('an aborted transition', () => {
  beforeEach(() => {
    waapi = installFakeWaapi('manual')
  })

  it.each(TRANSITION_IDS)('%s stops at once: every animation cancelled, every added element gone', async (id) => {
    const controller = new AbortController()
    const ctx = context('chapter', { signal: controller.signal })
    const children = [...ctx.container.children]
    const running = TRANSITIONS[id].run(ctx)
    await Promise.resolve()
    expect(waapi!.animations.length).toBeGreaterThan(0)
    controller.abort()
    await expect(running).resolves.toBeUndefined()
    expect(waapi!.animations.filter((a) => a.state === 'running')).toEqual([])
    expect([...ctx.container.children]).toEqual(children)
    expect(ctx.to.getAttribute('style')).toBeNull()
  })

  it.each(TRANSITION_IDS)('%s started with an already aborted signal does nothing', async (id) => {
    const controller = new AbortController()
    controller.abort()
    const ctx = context('chapter', { signal: controller.signal })
    await TRANSITIONS[id].run(ctx)
    expect(waapi!.animations.filter((a) => a.state === 'running')).toEqual([])
    expect(document.querySelectorAll('[data-transition-fx]')).toHaveLength(0)
  })
})

describe('zoom-through on a light device', () => {
  const device = (cores: number, saveData = false, coarse = false) => {
    vi.stubGlobal('navigator', { ...navigator, hardwareConcurrency: cores, connection: { saveData } })
    window.matchMedia = ((query: string) => ({ matches: coarse && query.includes('coarse') })) as unknown as typeof window.matchMedia
  }
  const zoomFilters = async () => {
    waapi = installFakeWaapi('auto')
    const ctx = context('chapter')
    await TRANSITIONS['zoom-through'].run(ctx)
    return waapi.animations.filter((a) => a.el === ctx.from).flatMap((a) => a.keyframes.map((k) => k.filter ?? null))
  }

  it('blurs the rushing scene on a capable device', async () => {
    device(8)
    expect(lightEffects()).toBe(false)
    expect(await zoomFilters()).toEqual(['blur(0px)', 'blur(4px)'])
  })

  it.each([
    ['4 cores or fewer', 4, false, false],
    ['the data saver', 8, true, false],
    ['a coarse (touch) pointer', 8, false, true],
  ])('skips the blur with %s', async (_, cores, saveData, coarse) => {
    device(cores as number, saveData as boolean, coarse as boolean)
    expect(lightEffects()).toBe(true)
    expect(await zoomFilters()).toEqual([null, null])
  })
})

describe('lettersSize', () => {
  it.each([[390, 844], [1440, 900]])('fits every title length on one line at %ix%i', (width, height) => {
    for (let length = 1; length <= 120; length++) {
      const size = lettersSize(width, height, length)
      expect(size * length * GLYPH_EM, `${length} chars`).toBeLessThanOrEqual(width * 0.92)
      expect(size).toBeLessThanOrEqual(height / 2)
    }
  })

  it('a long title at 390 gets smaller letters than a short one', () => {
    expect(lettersSize(390, 844, 40)).toBeLessThan(lettersSize(390, 844, 10))
    expect(lettersSize(390, 844, 40)).toBe(16)
  })
})

describe('portalGeometry', () => {
  const box = { left: 0, top: 0, width: 1000, height: 600 } as DOMRect

  it('opens at the centre of the clicked card, wide enough to reach the farthest corner', () => {
    const card = { left: 100, top: 500, width: 200, height: 80 } as DOMRect
    const g = portalGeometry(box, card)
    expect([g.x, g.y]).toEqual([200, 540])
    expect(g.radius).toBe(Math.ceil(Math.hypot(800, 540)))
  })

  it('opens at the centre without a card', () => {
    expect(portalGeometry(box)).toEqual({ x: 500, y: 300, radius: Math.ceil(Math.hypot(500, 300)) })
  })
})
