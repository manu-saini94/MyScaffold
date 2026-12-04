// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { MotionGlobalConfig } from 'motion/react'
import { resetServerClock } from '../../services/serverClock'
import type { SceneLayout } from '../scenes/layouts/schema'
import { installDomStubs, json, openWorld, renderWorldAt, stubFetch } from './test-support'

// The viewer draws the chapter's scene layout when it has one, and the legacy layout otherwise (registry.test.ts has
// the full order). Here, through the real route: the lazy chunk loads, gets its params, and opens the lightbox.
const sceneLayout = (layout: string, params: Record<string, unknown> = {}): SceneLayout =>
  ({ id: `ours-${layout}`, name: 'Ours', definition: { layout, params } }) as SceneLayout

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true
})
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false
})
beforeEach(() => {
  localStorage.clear()
  installDomStubs()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  resetServerClock()
})

async function openStory(world: ReturnType<typeof openWorld>) {
  stubFetch(() => json(world))
  renderWorldAt('/world/our-firsts')
  fireEvent.click(await screen.findByRole('button', { name: 'Continue' }))
}

describe('WorldRoute layout resolution', () => {
  it("draws the chapter's scene layout with its params, over the legacy enum", async () => {
    await openStory(openWorld({ layout: 'POLAROID_TABLE', sceneLayout: sceneLayout('card-stack', { visible: 2 }) }))
    expect(await screen.findByRole('region', { name: 'Photos' })).toBeTruthy()
    expect(screen.getByText('1 of 4')).toBeTruthy()
    expect(document.querySelectorAll('[data-index]')).toHaveLength(2) // visible: 2 reached the component
    fireEvent.click(screen.getByRole('button', { name: 'Open Moment 1' }))
    expect(await screen.findByRole('dialog')).toBeTruthy()
  })

  it('a chapter without a scene layout still draws its legacy layout', async () => {
    await openStory(openWorld({ layout: 'MEMORY_WALL', sceneLayout: null }))
    expect(await screen.findByRole('button', { name: 'Open Moment 3' })).toBeTruthy()
    expect(screen.queryByText(/ of 4$/)).toBeNull()
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
  })
})
