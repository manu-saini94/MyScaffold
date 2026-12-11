// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

/** A stand-in for Web Audio: counts the contexts made and the notes started. */
let contexts = 0
let notes = 0
const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() })
const node = () => ({ connect: vi.fn(), disconnect: vi.fn() })

class FakeAudioContext {
  state = 'running'
  currentTime = 0
  destination = {}
  constructor() {
    contexts++
  }
  resume = () => Promise.resolve()
  createGain = () => ({ ...node(), gain: param() })
  createOscillator = () => ({ ...node(), type: 'sine', frequency: param(), start: () => notes++, stop: vi.fn(), onended: null })
}

let hoverCapable = true

beforeEach(() => {
  contexts = 0
  notes = 0
  hoverCapable = true
  localStorage.clear()
  vi.resetModules()
  vi.useFakeTimers()
  vi.stubGlobal('AudioContext', FakeAudioContext)
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: query === '(hover: hover)' && hoverCapable }))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const engine = () => import('./soundEngine')

describe('the sound engine', () => {
  it('makes no AudioContext until a gesture unlocks it, and then only one', async () => {
    const { playSound, unlockAudio } = await engine()
    playSound('music-box', 50)
    expect(contexts).toBe(0)
    unlockAudio()
    unlockAudio()
    expect(contexts).toBe(1)
  })

  it('synthesises every preset but "off"', async () => {
    const { SOUND_IDS, playSound, unlockAudio } = await engine()
    unlockAudio()
    for (const id of SOUND_IDS) {
      notes = 0
      playSound(id, 50)
      expect(notes > 0, id).toBe(id !== 'off')
    }
  })

  it('stays silent at volume 0, for an unknown id and while the music mute is set', async () => {
    const { playSound, unlockAudio } = await engine()
    const { writeMuted } = await import('../../services/music')
    unlockAudio()
    playSound('music-box', 0)
    playSound('trumpet', 50)
    writeMuted(true)
    playSound('music-box', 50)
    expect(notes).toBe(0)
  })
})

// music-box is 2 notes, fairy-sparkle 4: the count says which sound played
const SOUNDS = { hover: 'fairy-sparkle', click: 'music-box', volume: 50 }

async function page(sounds: typeof SOUNDS | null = SOUNDS) {
  const { useSoundEffects } = await import('./useSoundEffects')
  function Page() {
    useSoundEffects(sounds ?? undefined)
    return (
      <>
        <button type="button">
          <span>Open</span>
        </button>
        <a href="#video">Video</a>
        <p>Plain words</p>
        <button type="button" disabled>
          Locked
        </button>
        <button type="button" data-sound="off">
          Quiet
        </button>
      </>
    )
  }
  render(<Page />)
}

const hover = (text: string, from?: Element, pointerType = 'mouse') =>
  fireEvent.pointerOver(screen.getByText(text), { pointerType, relatedTarget: from ?? document.body })
const click = (text: string) => fireEvent.click(screen.getByText(text))
const heard = () => {
  const played = notes
  notes = 0
  vi.advanceTimersByTime(1000)
  return played
}

describe('the delegated listener', () => {
  it('plays the click sound for a button or a link, from any element inside it, and nothing for plain text', async () => {
    await page()
    click('Open')
    expect(heard()).toBe(2)
    click('Video')
    expect(heard()).toBe(2)
    click('Plain words')
    click('Quiet')
    expect(heard()).toBe(0)
  })

  it('covers elements added after it started', async () => {
    await page()
    const later = document.createElement('div')
    later.setAttribute('role', 'button')
    later.textContent = 'A new video'
    document.body.append(later)
    click('A new video')
    expect(heard()).toBe(2)
    later.remove()
  })

  it('plays hover sounds only after the first gesture', async () => {
    await page()
    hover('Open')
    expect(heard()).toBe(0)
    expect(contexts).toBe(0)
    click('Plain words')
    hover('Open')
    expect(heard()).toBe(4)
  })

  it('skips hover for touch, for screens that cannot hover, and for a disabled button', async () => {
    await page()
    click('Plain words')
    hover('Open', undefined, 'touch')
    hover('Locked')
    hoverCapable = false
    hover('Video')
    expect(heard()).toBe(0)
  })

  it('does not repeat while the pointer moves inside one element, and throttles a sweep across several', async () => {
    await page()
    click('Plain words')
    hover('Open', screen.getByRole('button', { name: 'Open' }))
    expect(heard()).toBe(0)
    hover('Open')
    hover('Video')
    expect(notes).toBe(4)
    vi.advanceTimersByTime(200)
    hover('Video')
    expect(notes).toBe(8)
  })

  it('unlocks the audio on a click while muted, so the click that unmutes is heard afterwards', async () => {
    const { writeMuted } = await import('../../services/music')
    await page()
    writeMuted(true)
    click('Open')
    expect(heard()).toBe(0)
    expect(contexts).toBe(1)
    writeMuted(false)
    hover('Video')
    expect(heard()).toBe(4)
  })

  it('is silent with no settings and while muted', async () => {
    const { writeMuted } = await import('../../services/music')
    await page()
    writeMuted(true)
    click('Open')
    hover('Video')
    expect(heard()).toBe(0)
    cleanup()
    writeMuted(false)
    await page(null)
    click('Open')
    expect(heard()).toBe(0)
  })
})
