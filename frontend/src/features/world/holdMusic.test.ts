// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { claimMusic, holdMusic, releaseMusic } from './worldMusic'

let play: ReturnType<typeof vi.fn>
let pause: ReturnType<typeof vi.fn>

beforeEach(() => {
  localStorage.clear()
  play = vi.fn(() => Promise.resolve())
  pause = vi.fn()
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play as never)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause as never)
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('holdMusic', () => {
  it('pauses the song and carries on only when every hold is let go', () => {
    const who = Symbol('world')
    claimMusic(who, '/assets/music/song.mp3', true)
    const first = holdMusic()
    const second = holdMusic()
    expect(pause).toHaveBeenCalled()
    first()
    first() // letting go twice counts once
    expect(play).toHaveBeenCalledTimes(1)
    second()
    expect(play).toHaveBeenCalledTimes(2)
    releaseMusic(who, true)
  })

  it('keeps a song that arrives during a hold waiting', () => {
    const who = Symbol('world')
    const release = holdMusic()
    claimMusic(who, '/assets/music/late.mp3', true)
    expect(play).not.toHaveBeenCalled()
    release()
    expect(play).toHaveBeenCalledTimes(1)
    releaseMusic(who, true)
  })
})
