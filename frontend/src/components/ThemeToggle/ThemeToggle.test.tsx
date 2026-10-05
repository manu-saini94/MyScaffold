// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { bootThemeLayers, MODE_KEY, PALETTE_KEY } from '../../themes/layers'
import { ThemeToggle } from './ThemeToggle'

function stubMedia(reducedMotion: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reducedMotion && query.includes('reduce'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

const root = document.documentElement
const radio = (name: string) => screen.getByRole('radio', { name })
const modeButton = () => screen.getByRole('button', { name: 'Dark mode' })

beforeEach(() => {
  localStorage.clear()
  document.head.innerHTML = '<meta name="theme-color" content="#ffffff">'
  root.className = ''
  stubMedia(true)
  bootThemeLayers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  Reflect.deleteProperty(document, 'startViewTransition')
})

describe('palette picker', () => {
  it('is a radiogroup of the three palettes with royal checked by default', () => {
    render(<ThemeToggle />)
    expect(screen.getByRole('radiogroup', { name: 'Colour palette' })).toBeTruthy()
    expect(screen.getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(['Royal', 'Love', 'Rose'])
    expect(radio('Royal').getAttribute('aria-checked')).toBe('true')
    expect(radio('Royal').tabIndex).toBe(0)
    expect(radio('Love').tabIndex).toBe(-1)
  })

  it('picks a palette on click and persists it', () => {
    render(<ThemeToggle />)
    fireEvent.click(radio('Love'))
    expect(root.dataset.palette).toBe('love')
    expect(localStorage.getItem(PALETTE_KEY)).toBe('love')
    expect(radio('Love').getAttribute('aria-checked')).toBe('true')
    expect(radio('Royal').getAttribute('aria-checked')).toBe('false')
  })

  it('moves the selection and focus with the arrow keys, wrapping around', () => {
    render(<ThemeToggle />)
    fireEvent.keyDown(radio('Royal'), { key: 'ArrowLeft' })
    expect(root.dataset.palette).toBe('rose')
    expect(document.activeElement).toBe(radio('Rose'))
    fireEvent.keyDown(radio('Rose'), { key: 'ArrowRight' })
    expect(root.dataset.palette).toBe('royal')
  })
})

describe('mode toggle', () => {
  it('is a pressed toggle that flips light and dark and persists it', () => {
    render(<ThemeToggle />)
    expect(modeButton().getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(modeButton())
    expect(root.dataset.mode).toBe('dark')
    expect(localStorage.getItem(MODE_KEY)).toBe('dark')
    expect(modeButton().getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(modeButton())
    expect(root.dataset.mode).toBe('light')
  })

  it('without View Transitions it crossfades via a temporary class, then removes it', () => {
    stubMedia(false)
    vi.useFakeTimers()
    render(<ThemeToggle />)
    fireEvent.click(modeButton())
    expect(root.classList.contains('theme-fading')).toBe(true)
    expect(root.dataset.mode).toBe('dark')
    vi.advanceTimersByTime(500)
    expect(root.classList.contains('theme-fading')).toBe(false)
  })

  it('with View Transitions it commits inside the transition and animates a circular reveal', async () => {
    stubMedia(false)
    const animate = vi.fn()
    root.animate = animate as unknown as typeof root.animate
    const start = vi.fn((update: () => void) => {
      update()
      return { ready: Promise.resolve() }
    })
    Object.defineProperty(document, 'startViewTransition', { value: start, configurable: true })

    render(<ThemeToggle />)
    fireEvent.click(modeButton())
    await Promise.resolve()
    await Promise.resolve()

    expect(start).toHaveBeenCalledTimes(1)
    expect(root.dataset.mode).toBe('dark')
    expect(animate).toHaveBeenCalledTimes(1)
    const [keyframes, options] = animate.mock.calls[0]!
    expect(keyframes.clipPath[0]).toMatch(/^circle\(0px at /)
    expect(options.pseudoElement).toBe('::view-transition-new(root)')
  })
})
