// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { installDomStubs, showAll } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import FilmstripReel, { frameNumber } from './index'
import { FILMSTRIP_REEL_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const reel = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-reel]')!
const scss = () => readFileSync(resolve(process.cwd(), 'src/features/scenes/layouts/filmstrip-reel/FilmstripReel.module.scss'), 'utf8')

describe('filmstrip reel', () => {
  it('numbers frames the way film does: 1, 1A, 2, 2A ...', () => {
    expect([0, 1, 2, 3, 4].map(frameNumber)).toEqual(['1', '1A', '2', '2A', '3'])
  })

  it('one frame per photo on a sideways reel, with sprocket rows and frame numbers', () => {
    const { container } = renderLayout(FilmstripReel, moments(5), FILMSTRIP_REEL_DEFAULTS)
    expect(screen.getAllByRole('button', { name: /^Open/ })).toHaveLength(5)
    expect(reel(container).hasAttribute('data-sprockets')).toBe(true)
    expect(container.textContent).toContain('2A')
    cleanup()
    const plain = renderLayout(FilmstripReel, moments(5), { ...FILMSTRIP_REEL_DEFAULTS, sprockets: false, frameNumbers: false })
    expect(reel(plain.container).hasAttribute('data-sprockets')).toBe(false)
    expect(plain.container.textContent).not.toContain('2A')
  })

  it('snaps frame by frame, and scrolls smoothly only without reduced motion', () => {
    const css = scss()
    expect(css).toMatch(/scroll-snap-type: x mandatory/)
    expect(css).toMatch(/scroll-snap-align: center/)
    expect(css).toMatch(/@include reduced-motion \{\s*scroll-behavior: auto;/)
  })

  it('is one Tab stop; Left and Right step frame by frame; Enter opens', () => {
    const { onOpenPhoto } = renderLayout(FilmstripReel, moments(5), FILMSTRIP_REEL_DEFAULTS)
    expect(screen.getAllByRole('button', { name: /^Open/ }).filter((b) => b.tabIndex === 0)).toHaveLength(1)
    focusOn(screen.getByRole('button', { name: 'Open Moment 1' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe('Open Moment 3')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    expect(focusedName()).toBe('Open Moment 2')
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(1)
  })

  it('the mouse buttons wind the reel one frame either way', () => {
    const { container } = renderLayout(FilmstripReel, moments(5), FILMSTRIP_REEL_DEFAULTS)
    const track = reel(container)
    const scrollBy = vi.fn()
    track.scrollBy = scrollBy
    Object.defineProperty(track, 'clientWidth', { value: 800 })
    Object.defineProperty(track, 'scrollWidth', { value: 2400 })
    fireEvent.click(screen.getByRole('button', { name: 'Wind the reel on', hidden: true }))
    expect(scrollBy).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }))
    expect(scrollBy.mock.calls[0]![0].left).toBeGreaterThan(0)
  })

  it('reduced motion: no entrance movement and an instant wind', () => {
    preferReducedMotion()
    const { container } = renderLayout(FilmstripReel, moments(3), FILMSTRIP_REEL_DEFAULTS)
    expect(container.querySelector('[data-reduced]')).not.toBeNull()
    const track = reel(container)
    const scrollBy = vi.fn()
    track.scrollBy = scrollBy
    fireEvent.click(screen.getByRole('button', { name: 'Wind the reel back', hidden: true }))
    expect(scrollBy).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'auto' }))
  })

  it('finishes when the end of the reel comes into view, once; at once when empty', () => {
    const { container, onFinished } = renderLayout(FilmstripReel, moments(3), FILMSTRIP_REEL_DEFAULTS)
    // the end mark is the reel's last child, so scrolling to the last frame is what finishes it
    expect(reel(container).lastElementChild!.getAttribute('aria-hidden')).toBe('true')
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
    cleanup()
    expect(renderLayout(FilmstripReel, [], FILMSTRIP_REEL_DEFAULTS).onFinished).toHaveBeenCalledTimes(1)
  })
})
