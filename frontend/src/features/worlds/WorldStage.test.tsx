// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, waitFor } from '@testing-library/react'
import { createRef } from 'react'
import type { TransitionContext, TransitionEntry } from './transitions/types'
import { WorldStage, type StageHandle } from './WorldStage'
import { deferred, renderWithStore, setupDom, testWorld, type Deferred } from './test-support'

const A = testWorld('a')
const B = testWorld('b', { enterTransition: 'portal' })

let preloads: Deferred[]
let runs: { ctx: TransitionContext; done: Deferred }[]
let asked: [string, boolean][]

const preload = vi.fn(() => {
  const d = deferred()
  preloads.push(d)
  return d.promise
})

const transitionFor = (id: string, reducedMotion: boolean): TransitionEntry => {
  asked.push([id, reducedMotion])
  return {
    id: 'portal',
    label: 'test',
    duration: 1,
    easing: 'linear',
    run: (ctx) => {
      const done = deferred()
      runs.push({ ctx, done })
      return done.promise
    },
  }
}

const mountedWorlds = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>('section[data-world]')].map((el) => el.dataset.world)

function setup() {
  const handle = createRef<StageHandle>()
  const onChange = vi.fn()
  const view = renderWithStore(<WorldStage initial={A} handle={handle} onChange={onChange} preload={preload} transitionFor={transitionFor} />)
  return { handle, onChange, container: view.container }
}

beforeEach(() => {
  preloads = []
  runs = []
  asked = []
  preload.mockClear()
})

afterEach(cleanup)

describe('WorldStage', () => {
  beforeEach(() => setupDom())

  it('waits for a lazy effect’s chunk before it mounts the next world', async () => {
    const chunk = deferred()
    const lazyFor = (id: string, reducedMotion: boolean): TransitionEntry => ({ ...transitionFor(id, reducedMotion), preload: () => chunk.promise })
    const handle = createRef<StageHandle>()
    const view = renderWithStore(<WorldStage initial={A} handle={handle} preload={preload} transitionFor={lazyFor} />)
    act(() => {
      void handle.current!.go(B)
    })
    await act(async () => preloads[0]!.resolve())
    // the world's photos are in, the chunk is not: nothing mounted, nothing running
    expect(mountedWorlds(view.container)).toEqual(['a'])
    expect(runs).toHaveLength(0)
    await act(async () => chunk.resolve())
    await waitFor(() => expect(runs).toHaveLength(1))
    expect(mountedWorlds(view.container)).toEqual(['a', 'b'])
  })

  it('preloads the next world, mounts it over the current one, and unmounts the old one only after the transition', async () => {
    const { handle, onChange, container } = setup()
    expect(mountedWorlds(container)).toEqual(['a'])

    let going!: Promise<boolean>
    act(() => {
      going = handle.current!.go(B)
    })
    expect(preload).toHaveBeenCalledWith(B)
    // preload still pending: nothing mounted yet, no transition started
    expect(mountedWorlds(container)).toEqual(['a'])
    expect(runs).toHaveLength(0)

    await act(async () => preloads[0]!.resolve())
    await waitFor(() => expect(runs).toHaveLength(1))
    expect(mountedWorlds(container)).toEqual(['a', 'b'])
    const { ctx } = runs[0]!
    expect(ctx.from.dataset.world).toBe('a')
    expect(ctx.to.dataset.world).toBe('b')
    expect(ctx.container.contains(ctx.to)).toBe(true)
    expect([ctx.fromTheme, ctx.toTheme, ctx.title]).toEqual([null, null, 'World b'])
    expect([ctx.durationMs, ctx.easing]).toEqual([1, 'linear'])
    expect(asked).toEqual([['portal', false]])
    // both layers are inert while the transition runs
    expect([ctx.from, ctx.to].map((el) => el.hasAttribute('inert'))).toEqual([true, true])
    expect(onChange).not.toHaveBeenCalled()

    await act(async () => runs[0]!.done.resolve())
    await expect(going).resolves.toBe(true)
    expect(mountedWorlds(container)).toEqual(['b'])
    expect(onChange).toHaveBeenCalledWith(B)
    expect(container.querySelector('section[data-world="b"]')!.hasAttribute('inert')).toBe(false)
  })

  it('ignores a second go while one runs, and a go to the world already shown', async () => {
    const { handle } = setup()
    await expect(handle.current!.go(A)).resolves.toBe(false)
    let first!: Promise<boolean>
    act(() => {
      first = handle.current!.go(B)
    })
    await expect(handle.current!.go(testWorld('c'))).resolves.toBe(false)
    expect(preload).toHaveBeenCalledTimes(1)
    await act(async () => preloads[0]!.resolve())
    await waitFor(() => expect(runs).toHaveLength(1))
    await act(async () => runs[0]!.done.resolve())
    await expect(first).resolves.toBe(true)
  })
})

describe('WorldStage under reduced motion', () => {
  beforeEach(() => setupDom(true))

  it('asks the registry for the reduced-motion effect', async () => {
    const { handle } = setup()
    let going!: Promise<boolean>
    act(() => {
      going = handle.current!.go(B)
    })
    await act(async () => preloads[0]!.resolve())
    await waitFor(() => expect(runs).toHaveLength(1))
    expect(asked).toEqual([['portal', true]])
    await act(async () => runs[0]!.done.resolve())
    await going
  })
})
