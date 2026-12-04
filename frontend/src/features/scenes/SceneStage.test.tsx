// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { bootThemeLayers } from '../../themes/layers'
import { installFakeWaapi, type FakeWaapi } from '../worlds/transitions/test-waapi'
import type { ResolvedTransition, SceneTransitionChoice } from '../worlds/transitions/resolve'
import type { TransitionContext } from '../worlds/transitions/types'
import { sceneHeadingId, useSceneLayer } from './sceneLayer'
import { SceneStage } from './SceneStage'
import type { SceneInfo } from './stage'
import { sceneThemeSchema } from './theme/schema'

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const theme = (id: string) => sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, `${id}.json`), 'utf8'))).definition
const TWILIGHT = theme('twilight-blend')
const BLUSH = theme('minimal-blush')

const info = (key: string): SceneInfo => ({ title: `Chapter ${key}`, theme: key === 'b' ? BLUSH : TWILIGHT, transitionIn: 'shutter', transitionMs: 1500, transitionEasing: 'linear' })

interface Run {
  ctx: TransitionContext
  finish: () => void
}

let runs: Run[]
let asked: [SceneTransitionChoice, boolean][]
let gates: Map<string, () => void>
let waapi: FakeWaapi

const signals = new Map<string, AbortSignal>()
const load = vi.fn((key: string, signal: AbortSignal) => {
  signals.set(key, signal)
  if (!gates.has(key)) return Promise.resolve(info(key))
  return new Promise<SceneInfo>((res) => gates.set(key, () => res(info(key))))
})

/** A stand-in effect that runs until the test finishes it, or until it is aborted (then it resolves at once). */
const transitionFor = (choice: SceneTransitionChoice, reducedMotion: boolean): ResolvedTransition => {
  asked.push([choice, reducedMotion])
  return {
    durationMs: 1500,
    easing: 'linear',
    entry: {
      id: 'shutter',
      label: 'test',
      duration: 1,
      easing: 'linear',
      run: (ctx) =>
        new Promise<void>((done) => {
          ctx.signal?.addEventListener('abort', () => done())
          runs.push({ ctx, finish: done })
        }),
    },
  }
}

const scene = (key: string) => (
  <div data-theme-scope="">
    <h1>Chapter {key}</h1>
  </div>
)

function stage(target: string, extra: Partial<Parameters<typeof SceneStage>[0]> = {}) {
  return <SceneStage target={target} load={load} render={scene} transitionFor={transitionFor} {...extra} />
}

const layers = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('[data-scene-layer]')].map((el) => el.dataset.sceneLayer)
const scopeAnimations = () => waapi.animations.filter((a) => (a.el as HTMLElement).hasAttribute('data-theme-scope'))

function setupDom(reduced = false) {
  localStorage.clear()
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduced && query.includes('reduced-motion'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  bootThemeLayers()
}

beforeEach(() => {
  runs = []
  asked = []
  gates = new Map()
  signals.clear()
  load.mockClear()
  waapi = installFakeWaapi('manual')
})

afterEach(() => {
  cleanup()
  waapi.restore()
})

describe('SceneStage', () => {
  beforeEach(() => setupDom())

  it('waits for a lazy effect’s chunk before it mounts the next scene; a newer target stops the wait', async () => {
    let release!: () => void
    const chunk = new Promise<void>((res) => (release = res))
    const preload = vi.fn(() => chunk)
    const lazyFor = (choice: SceneTransitionChoice, reducedMotion: boolean): ResolvedTransition => {
      const chosen = transitionFor(choice, reducedMotion)
      return { ...chosen, entry: { ...chosen.entry, preload } }
    }
    const view = render(stage('a', { transitionFor: lazyFor }))
    view.rerender(stage('b', { transitionFor: lazyFor }))
    await waitFor(() => expect(preload).toHaveBeenCalledTimes(1))
    // scene b is loaded, its effect's chunk is not: nothing mounted, nothing running
    expect(layers(view.container)).toEqual(['a'])
    expect(runs).toHaveLength(0)
    await act(async () => release())
    await waitFor(() => expect(runs).toHaveLength(1))
    expect(layers(view.container)).toEqual(['a', 'b'])
    await act(async () => runs[0]!.finish())
    await waitFor(() => expect(layers(view.container)).toEqual(['b']))
  })

  it('a newer target while a chunk loads goes straight on to the newest scene', async () => {
    const pending = new Promise<void>(() => undefined) // a chunk that never arrives
    const lazyFor = (choice: SceneTransitionChoice, reducedMotion: boolean): ResolvedTransition => {
      const chosen = transitionFor(choice, reducedMotion)
      return (choice as SceneInfo).title === 'Chapter b' ? { ...chosen, entry: { ...chosen.entry, preload: () => pending } } : chosen
    }
    const view = render(stage('a', { transitionFor: lazyFor }))
    view.rerender(stage('b', { transitionFor: lazyFor }))
    await waitFor(() => expect(asked).toHaveLength(1))
    view.rerender(stage('c', { transitionFor: lazyFor }))
    await waitFor(() => expect(runs).toHaveLength(1))
    expect(runs[0]!.ctx.to.dataset.sceneLayer).toBe('c')
    await act(async () => runs[0]!.finish())
    await waitFor(() => expect(layers(view.container)).toEqual(['c']))
  })

  it('shows the first scene at once, without preloading or announcing it', () => {
    const { container } = render(stage('a'))
    expect(layers(container)).toEqual(['a'])
    expect(load).not.toHaveBeenCalled()
    expect(container.querySelector('[aria-live="polite"]')!.textContent).toBe('')
  })

  it('preloads the next scene, mounts it over the current one, runs one clock for effect and morph, then unmounts the old one', async () => {
    gates.set('b', () => undefined)
    const view = render(stage('a'))
    view.rerender(stage('b'))
    expect(load).toHaveBeenCalledWith('b', expect.any(AbortSignal))
    // preload pending: nothing mounted yet, no transition started
    expect(layers(view.container)).toEqual(['a'])
    expect(runs).toHaveLength(0)

    await act(async () => gates.get('b')!())
    await waitFor(() => expect(runs).toHaveLength(1))
    expect(layers(view.container)).toEqual(['a', 'b'])
    const { ctx } = runs[0]!
    expect([ctx.from.dataset.sceneLayer, ctx.to.dataset.sceneLayer]).toEqual(['a', 'b'])
    expect([ctx.fromTheme, ctx.toTheme]).toEqual([TWILIGHT, BLUSH])
    expect([ctx.durationMs, ctx.easing, ctx.title]).toEqual([1500, 'linear', 'Chapter b'])
    expect(ctx.container.contains(ctx.to)).toBe(true)
    expect(asked).toEqual([[info('b'), false]])
    // both layers are inert while the transition runs
    expect([ctx.from, ctx.to].map((el) => el.hasAttribute('inert'))).toEqual([true, true])
    // the next scene's theme scope morphs from the old theme, on the transition's own clock
    const morph = scopeAnimations()
    expect(morph).toHaveLength(1)
    expect(ctx.to.contains(morph[0]!.el)).toBe(true)
    expect([morph[0]!.options.duration, morph[0]!.options.easing]).toEqual([1500, 'linear'])
    expect(morph[0]!.keyframes[0]!['--scene-bg']).toBe(TWILIGHT.palette.light.bg)
    expect(morph[0]!.keyframes[1]!['--scene-bg']).toBe(BLUSH.palette.light.bg)

    await act(async () => runs[0]!.finish())
    await waitFor(() => expect(layers(view.container)).toEqual(['b']))
    const settled = view.container.querySelector<HTMLElement>('[data-scene-layer="b"]')!
    expect(settled.hasAttribute('inert')).toBe(false)
    expect(settled.getAttribute('style') ?? '').toBe('')
    // focus on the new heading, which reads the title out: the live region stays quiet
    expect(document.activeElement).toBe(settled.querySelector('h1'))
    const live = view.container.querySelector('[aria-live="polite"]')!
    expect(live.getAttribute('aria-atomic')).toBe('true')
    expect(live.textContent).toBe('')
  })

  it('announces the title through the live region when focus cannot land on a heading', async () => {
    const plain = (key: string) => <p>Text of {key}</p>
    const view = render(stage('a', { render: plain }))
    view.rerender(stage('b', { render: plain }))
    await waitFor(() => expect(runs).toHaveLength(1))
    await act(async () => runs[0]!.finish())
    await waitFor(() => expect(layers(view.container)).toEqual(['b']))
    expect(document.activeElement).toBe(view.container.querySelector('[data-scene-layer="b"]'))
    expect(view.container.querySelector('[aria-live="polite"]')!.textContent).toBe('Chapter b')
  })

  it('leaves focus the viewer put outside the stage where it is, and announces instead', async () => {
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    const view = render(stage('a'))
    view.rerender(stage('b'))
    await waitFor(() => expect(runs).toHaveLength(1))
    outside.focus()
    await act(async () => runs[0]!.finish())
    await waitFor(() => expect(layers(view.container)).toEqual(['b']))
    expect(document.activeElement).toBe(outside)
    expect(view.container.querySelector('[aria-live="polite"]')!.textContent).toBe('Chapter b')
    outside.remove()
  })

  it('gives each layer its own heading id and pauses the old chapter while the transition runs', async () => {
    const seen: [string, string, boolean][] = []
    function Probe({ k }: { k: string }) {
      const layer = useSceneLayer()
      seen.push([k, layer.headingId, layer.paused])
      return <h1 id={layer.headingId}>Chapter {k}</h1>
    }
    const settledOn = vi.fn()
    const probe = (key: string) => <Probe k={key} />
    const view = render(stage('a', { render: probe, onSettle: settledOn }))
    view.rerender(stage('b', { render: probe, onSettle: settledOn }))
    await waitFor(() => expect(runs).toHaveLength(1))
    const ids = [...view.container.querySelectorAll('h1')].map((h) => h.id)
    expect(ids).toEqual([sceneHeadingId(0), sceneHeadingId(1)])
    expect(seen.filter(([k]) => k === 'a').at(-1)![2]).toBe(true)
    expect(seen.filter(([k]) => k === 'b').at(-1)![2]).toBe(false)
    await act(async () => runs[0]!.finish())
    await waitFor(() => expect(settledOn).toHaveBeenCalledWith('b', sceneHeadingId(1)))
    expect(seen.filter(([k]) => k === 'b').at(-1)![2]).toBe(false)
  })

  it('moves focus to the new heading when the focused one leaves the page', async () => {
    let toStory = () => undefined as void
    function Chapter({ k }: { k: string }) {
      const [story, setStory] = useState(false)
      toStory = () => setStory(true)
      return story ? <h2>Story {k}</h2> : <h1>Intro {k}</h1>
    }
    const chapters = (key: string) => <Chapter key={key} k={key} />
    const view = render(stage('a', { render: chapters }))
    view.rerender(stage('b', { render: chapters }))
    await waitFor(() => expect(runs).toHaveLength(1))
    await act(async () => runs[0]!.finish())
    await waitFor(() => expect(document.activeElement!.textContent).toBe('Intro b'))
    act(() => toStory())
    await waitFor(() => expect(document.activeElement!.textContent).toBe('Story b'))
  })

  it('stops carrying focus over once the viewer acts (a key or a pointer press)', async () => {
    let toStory = () => undefined as void
    function Chapter({ k }: { k: string }) {
      const [story, setStory] = useState(false)
      toStory = () => setStory(true)
      return story ? <h2>Story {k}</h2> : <h1>Intro {k}</h1>
    }
    const chapters = (key: string) => <Chapter key={key} k={key} />
    const view = render(stage('a', { render: chapters }))
    view.rerender(stage('b', { render: chapters }))
    await waitFor(() => expect(runs).toHaveLength(1))
    await act(async () => runs[0]!.finish())
    await waitFor(() => expect(document.activeElement!.textContent).toBe('Intro b'))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))
    act(() => toStory())
    await act(async () => undefined)
    expect(document.activeElement).toBe(document.body)
  })

  it('a newer target cuts the running transition short, settles it, then goes on to the newest', async () => {
    const settledOn = vi.fn()
    const spoken: string[] = []
    const view = render(stage('a', { onSettle: settledOn }))
    const live = view.container.querySelector('[aria-live="polite"]')!
    new MutationObserver(() => spoken.push(live.textContent ?? '')).observe(live, { childList: true, characterData: true, subtree: true })
    view.rerender(stage('b', { onSettle: settledOn }))
    await waitFor(() => expect(runs).toHaveLength(1))
    const first = runs[0]!.ctx
    const firstMorph = scopeAnimations()[0]!

    view.rerender(stage('c', { onSettle: settledOn }))
    expect(first.signal!.aborted).toBe(true)
    expect(firstMorph.state).toBe('cancelled')
    await waitFor(() => expect(runs).toHaveLength(2))
    // the cut-short transition settled on its own scene, and the next one starts from there
    expect(layers(view.container)).toEqual(['b', 'c'])
    expect([runs[1]!.ctx.from.dataset.sceneLayer, runs[1]!.ctx.to.dataset.sceneLayer]).toEqual(['b', 'c'])

    await act(async () => runs[1]!.finish())
    await waitFor(() => expect(layers(view.container)).toEqual(['c']))
    expect(document.activeElement!.textContent).toBe('Chapter c')
    // the cut-short scene was never settled on for the viewer: no settle call, no announcement
    await waitFor(() => expect(settledOn.mock.calls).toEqual([['c', sceneHeadingId(2)]]))
    expect(spoken.filter((t) => t.includes('Chapter b'))).toEqual([])
    expect(view.container.querySelectorAll('[data-transition-fx]')).toHaveLength(0)
  })

  it('a newer target during the preload skips the superseded scene entirely', async () => {
    gates.set('b', () => undefined)
    const view = render(stage('a'))
    view.rerender(stage('b'))
    view.rerender(stage('c'))
    // the superseded preload was told to stop
    expect(signals.get('b')!.aborted).toBe(true)
    expect(signals.get('c')!.aborted).toBe(false)
    await waitFor(() => expect(runs).toHaveLength(1))
    expect([runs[0]!.ctx.from.dataset.sceneLayer, runs[0]!.ctx.to.dataset.sceneLayer]).toEqual(['a', 'c'])
    await act(async () => runs[0]!.finish())
    await waitFor(() => expect(layers(view.container)).toEqual(['c']))
  })

  it('going back to the scene on screen during the preload runs no transition at all', async () => {
    gates.set('b', () => undefined)
    const view = render(stage('a'))
    view.rerender(stage('b'))
    view.rerender(stage('a'))
    await act(async () => gates.get('b')!())
    await act(async () => undefined)
    expect(runs).toHaveLength(0)
    expect(layers(view.container)).toEqual(['a'])
  })

  it('unmounting mid-transition aborts the effect, cancels the morph and never settles', async () => {
    const settledOn = vi.fn()
    const view = render(stage('a', { onSettle: settledOn }))
    view.rerender(stage('b', { onSettle: settledOn }))
    await waitFor(() => expect(runs).toHaveLength(1))
    const { ctx } = runs[0]!
    const morph = scopeAnimations()[0]!
    view.unmount()
    expect(ctx.signal!.aborted).toBe(true)
    expect(morph.state).toBe('cancelled')
    await act(async () => undefined)
    expect(ctx.container.isConnected).toBe(false)
    expect(settledOn).not.toHaveBeenCalled()
  })

  describe('scroll hold', () => {
    /** The stage inside its own scroller, whose scrollTop the test drives (jsdom does not scroll). */
    function scrolled(target: string, extra: Partial<Parameters<typeof SceneStage>[0]> = {}) {
      return (
        <div data-testid="scroller" style={{ overflowY: 'auto' }}>
          {stage(target, extra)}
        </div>
      )
    }
    function driveScroll(el: HTMLElement, start: number) {
      let top = start
      Object.defineProperty(el, 'scrollTop', { configurable: true, get: () => top, set: (v: number) => (top = v) })
      return {
        scrollTo: (v: number) => {
          top = v
          el.dispatchEvent(new Event('scroll'))
        },
        get top() {
          return top
        },
      }
    }

    it('holds the scroller still while the transition runs and lets it go once settled', async () => {
      const view = render(scrolled('a'))
      const scroll = driveScroll(view.getByTestId('scroller'), 120)
      view.rerender(scrolled('b'))
      await waitFor(() => expect(runs).toHaveLength(1))
      scroll.scrollTo(300)
      expect(scroll.top).toBe(120)

      await act(async () => runs[0]!.finish())
      await waitFor(() => expect(layers(view.container)).toEqual(['b']))
      expect(scroll.top).toBe(0)
      scroll.scrollTo(50)
      expect(scroll.top).toBe(50)
    })

    it('lets the scroller go even when the transition fails to start', async () => {
      const broken = () => {
        throw new Error('no such effect')
      }
      const view = render(scrolled('a', { transitionFor: broken }))
      const scroll = driveScroll(view.getByTestId('scroller'), 80)
      view.rerender(scrolled('b', { transitionFor: broken }))
      // it still settles on the next scene, and the scroller is free again
      await waitFor(() => expect(layers(view.container)).toEqual(['b']))
      scroll.scrollTo(40)
      expect(scroll.top).toBe(40)
    })
  })

  it('with the real registry an effect runs to the end and leaves one layer and nothing else', async () => {
    waapi.restore()
    waapi = installFakeWaapi('auto')
    const view = render(<SceneStage target="a" load={load} render={scene} />)
    view.rerender(<SceneStage target="b" load={load} render={scene} />)
    await waitFor(() => expect(layers(view.container)).toEqual(['b']))
    // shutter: six blades plus the next scene, all at 1500 ms on the linear clock
    const blades = waapi.animations.filter((a) => (a.el as HTMLElement).className.includes('blade'))
    expect(blades).toHaveLength(6)
    expect(blades.every((a) => a.options.duration === 1500 && a.options.easing === 'linear')).toBe(true)
    expect(view.container.querySelectorAll('[data-transition-fx]')).toHaveLength(0)
    expect(view.container.querySelector('[data-scene-layer="b"]')!.getAttribute('style') ?? '').toBe('')
  })
})

describe('SceneStage under reduced motion', () => {
  beforeEach(() => setupDom(true))

  it('asks for the reduced-motion transition and applies the new theme at once (no morph)', async () => {
    const view = render(stage('a'))
    view.rerender(stage('b'))
    await waitFor(() => expect(runs).toHaveLength(1))
    expect(asked[0]![1]).toBe(true)
    expect(runs[0]!.ctx.reducedMotion).toBe(true)
    expect(scopeAnimations()).toHaveLength(0)
    await act(async () => runs[0]!.finish())
    await waitFor(() => expect(layers(view.container)).toEqual(['b']))
  })
})
