// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { bootThemeLayers, MODE_KEY } from '../../themes/layers'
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

describe('header theme control', () => {
  it('is only the sun/moon toggle: no palette picker, no swatches', () => {
    const { container } = render(<ThemeToggle />)
    expect(screen.queryByRole('radiogroup')).toBeNull()
    expect(screen.queryAllByRole('radio')).toEqual([])
    expect(screen.getAllByRole('button')).toEqual([modeButton()])
    expect(container.querySelectorAll('button')).toHaveLength(1)
  })
})

describe('mode toggle', () => {
  it('is a pressed toggle that flips light and dark and persists it across a reload', () => {
    render(<ThemeToggle />)
    expect(modeButton().getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(modeButton())
    expect(root.dataset.mode).toBe('dark')
    expect(localStorage.getItem(MODE_KEY)).toBe('dark')
    expect(modeButton().getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(modeButton())
    expect(root.dataset.mode).toBe('light')
    expect(localStorage.getItem(MODE_KEY)).toBe('light')

    fireEvent.click(modeButton())
    cleanup()
    bootThemeLayers() // reload
    render(<ThemeToggle />)
    expect(root.dataset.mode).toBe('dark')
    expect(modeButton().getAttribute('aria-pressed')).toBe('true')
  })

  it('starts from the OS setting when the viewer has not chosen', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('dark') || query.includes('reduce'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    bootThemeLayers()
    render(<ThemeToggle />)
    expect(root.dataset.mode).toBe('dark')
    expect(modeButton().getAttribute('aria-pressed')).toBe('true')
    expect(localStorage.getItem(MODE_KEY)).toBeNull()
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
