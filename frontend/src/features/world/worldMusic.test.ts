// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { act, createElement } from 'react'
import { MusicToggle } from './MusicToggle'
import { claimMusic, musicStatus, releaseMusic, toggleMusic } from './worldMusic'

let play: ReturnType<typeof vi.fn>

beforeEach(() => {
  localStorage.clear()
  play = vi.fn(() => Promise.resolve())
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play as never)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('claimMusic on the track already playing', () => {
  it('keeps the same element but takes on the new volume and loop', () => {
    const first = Symbol('first')
    const second = Symbol('second')
    claimMusic(first, '/assets/music/song.mp3', true, 0.7, true)
    const audio = play.mock.contexts[0] as HTMLAudioElement
    expect(audio.volume).toBeCloseTo(0.7)
    expect(audio.loop).toBe(true)

    claimMusic(second, '/assets/music/song.mp3', true, 0.3, false)

    expect(play.mock.contexts).toHaveLength(1) // no new element, no restart
    expect(audio.volume).toBeCloseTo(0.3)
    expect(audio.loop).toBe(false)
    releaseMusic(second, true)
  })
})

describe('a song that cannot be played', () => {
  afterEach(() => cleanup())

  it('shows a quiet "song unavailable" state when the file fails to load (404, unsupported)', () => {
    const who = Symbol('world')
    render(createElement(MusicToggle))
    // the live region is there before anything fails, so the text is announced when it appears
    expect(screen.getByRole('status').textContent).toBe('')
    act(() => claimMusic(who, '/assets/music/missing.mp3', true))
    expect(screen.getByRole('button', { name: 'Mute music' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('')
    const audio = play.mock.contexts[0] as HTMLAudioElement

    act(() => {
      audio.dispatchEvent(new Event('error'))
    })

    expect(musicStatus()).toBe('unavailable')
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByRole('status').textContent).toMatch(/Song unavailable/)
    toggleMusic() // nothing to toggle: it stays unavailable and plays nothing new
    expect(musicStatus()).toBe('unavailable')
    expect(play).toHaveBeenCalledTimes(1)
    act(() => releaseMusic(who, true))
    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('plays again when the next chapter brings a different song', () => {
    const who = Symbol('world')
    render(createElement(MusicToggle))
    act(() => claimMusic(who, '/assets/music/missing.mp3', true))
    act(() => {
      ;(play.mock.contexts[0] as HTMLAudioElement).dispatchEvent(new Event('error'))
    })
    expect(musicStatus()).toBe('unavailable')

    act(() => claimMusic(who, '/assets/music/other.mp3', true))

    expect(musicStatus()).toBe('playing')
    expect(screen.getByRole('button', { name: 'Mute music' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('')
    act(() => releaseMusic(who, true))
  })

  it('says so when play() is refused because the source is unsupported', async () => {
    play.mockImplementation(() => Promise.reject(new DOMException('no source', 'NotSupportedError')))
    const who = Symbol('world')
    claimMusic(who, '/assets/music/odd.mp3', true)
    await vi.waitFor(() => expect(musicStatus()).toBe('unavailable'))
    releaseMusic(who, true)
  })

  it('still asks for a tap when autoplay is blocked', async () => {
    play.mockImplementation(() => Promise.reject(new DOMException('gesture', 'NotAllowedError')))
    const who = Symbol('world')
    claimMusic(who, '/assets/music/song.mp3', true)
    await vi.waitFor(() => expect(musicStatus()).toBe('blocked'))
    releaseMusic(who, true)
  })

  it('ignores an error from a track that was already let go', () => {
    const first = Symbol('first')
    const second = Symbol('second')
    claimMusic(first, '/assets/music/one.mp3', true)
    const old = play.mock.contexts[0] as HTMLAudioElement
    claimMusic(second, '/assets/music/two.mp3', true)
    old.dispatchEvent(new Event('error'))
    expect(musicStatus()).toBe('playing')
    releaseMusic(second, true)
  })
})
