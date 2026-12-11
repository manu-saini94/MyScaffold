// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { MotionGlobalConfig } from 'motion/react'
import { resetServerClock } from '../../services/serverClock'
import { clipMediaId, mediaSrcSet, mediaUrl } from '../../services/media'
import type { ClipRef } from '../../types/api'
import { clipMoments } from './clips'
import { installDomStubs, json, openWorld, renderWorldAt, stubFetch } from './test-support'

vi.mock('../../worlds/PolaroidTable/index', async () => ({
  default: (await import('../../worlds/_placeholder/PlaceholderLayout')).PlaceholderLayout,
}))

const clip = (n: number, over: Partial<ClipRef> = {}): ClipRef => ({
  id: `clip${n}`,
  caption: `Clip ${n}`,
  width: 1280,
  height: 720,
  durationMs: 4000,
  hasAudio: true,
  hasPoster: true,
  ...over,
})

const videoWorld = () =>
  openWorld({ nextSlug: null, kind: 'VIDEO', moments: [], clips: [clip(1), clip(2), clip(3)] })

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
  vi.restoreAllMocks()
  resetServerClock()
})

async function openPlayerAt(n: number) {
  stubFetch(() => json(videoWorld()))
  renderWorldAt('/world/our-firsts')
  fireEvent.click(await screen.findByRole('button', { name: 'Continue' }))
  const posters = await screen.findAllByRole('button', { name: /^Open Clip/ })
  fireEvent.click(posters[n - 1]!)
  return screen.findByRole('dialog', { name: `Clip ${n}` })
}

const videoIn = (el: HTMLElement) => el.querySelector('video')!

describe('a video chapter', () => {
  it('plays the tapped video in the player, not the photo viewer', async () => {
    const player = await openPlayerAt(2)
    expect(videoIn(player).getAttribute('src')).toBe('/api/media/clips/clip2/video')
    expect(videoIn(player).getAttribute('poster')).toBe('/api/media/clips/clip2/poster')
    expect(within(player).getByText('2 of 3')).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: 'Lightbox' })).toBeNull()
  })

  it('goes on when a video ends, and stops at the last', async () => {
    const player = await openPlayerAt(2)
    fireEvent.ended(videoIn(player))
    expect(videoIn(player).getAttribute('src')).toBe('/api/media/clips/clip3/video')
    fireEvent.ended(videoIn(player))
    expect(videoIn(player).getAttribute('src')).toBe('/api/media/clips/clip3/video')
    expect(within(player).getByRole('button', { name: 'Next' })).toHaveProperty('disabled', true)
  })

  it('steps with the buttons and the arrow keys, leaving the arrows to the video when it has focus', async () => {
    const player = await openPlayerAt(1)
    fireEvent.click(within(player).getByRole('button', { name: 'Next' }))
    fireEvent.keyDown(player, { key: 'ArrowRight' })
    expect(within(player).getByText('3 of 3')).toBeTruthy()
    fireEvent.keyDown(videoIn(player), { key: 'ArrowLeft' })
    expect(within(player).getByText('3 of 3')).toBeTruthy()
    fireEvent.keyDown(player, { key: 'ArrowLeft' })
    expect(within(player).getByText('2 of 3')).toBeTruthy()
  })

  it('closes on Escape and keeps the chapter open', async () => {
    const player = await openPlayerAt(1)
    fireEvent.keyDown(player, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Clip 1' })).toBeNull()
    expect(screen.queryByText('launcher')).toBeNull()
  })
})

describe('a reel', () => {
  const effects = { filter: 'SEPIA', transition: 'WIPE', trimStartMs: 1000, trimEndMs: 3000 } as const

  async function openReel() {
    const world = openWorld({ nextSlug: null, kind: 'VIDEO', moments: [], clips: [clip(1, { effects }), clip(2)] })
    stubFetch(() => json(world))
    renderWorldAt('/world/our-firsts')
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }))
    fireEvent.click((await screen.findAllByRole('button', { name: /^Open Clip/ }))[0]!)
    return screen.findByRole('dialog', { name: 'Clip 1' })
  }

  it('plays a video with its filter, from where its trim starts', async () => {
    const video = videoIn(await openReel())
    expect(video.style.filter).toContain('sepia')
    fireEvent.loadedMetadata(video)
    expect(video.currentTime).toBe(1)
  })

  it('moves on where the trim ends, bringing the next video in with the transition', async () => {
    const player = await openReel()
    const first = videoIn(player)
    first.currentTime = 2
    fireEvent.timeUpdate(first)
    expect(within(player).getByText('1 of 2')).toBeTruthy()
    first.currentTime = 3
    fireEvent.timeUpdate(first)
    expect(within(player).getByText('2 of 2')).toBeTruthy()
    expect(videoIn(player).className).toContain('wipe')
    expect(videoIn(player).style.filter).toBe('none')
  })

  it('cuts straight when stepping back', async () => {
    const player = await openReel()
    fireEvent.click(within(player).getByRole('button', { name: 'Next' }))
    fireEvent.click(within(player).getByRole('button', { name: 'Previous' }))
    expect(videoIn(player).className).not.toContain('wipe')
  })
})

describe('clip media ids', () => {
  it('resolve to the poster at every size, with a one-entry source set', () => {
    const id = clipMediaId('a/b')
    expect(mediaUrl(id, 'thumb')).toBe('/api/media/clips/a%2Fb/poster')
    expect(mediaUrl(id, 'full')).toBe('/api/media/clips/a%2Fb/poster')
    expect(mediaSrcSet(id).startsWith('/api/media/clips/a%2Fb/poster ')).toBe(true)
  })

  it('keep the videos in order as moments', () => {
    expect(clipMoments([clip(2), clip(1)]).map((m) => [m.media.mediaId, m.sortOrder])).toEqual([
      ['clip:clip2', 0],
      ['clip:clip1', 1],
    ])
  })
})
