// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { installDomStubs, showAll } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import ParallaxScroll, { driftOf } from './index'
import { PARALLAX_SCROLL_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const SCSS = readFileSync(resolve(process.cwd(), 'src/features/scenes/layouts/parallax-scroll/ParallaxScroll.module.scss'), 'utf8')

describe('parallax depths', () => {
  it('three layers by depth, the caption drifting against its photo', () => {
    expect([0, 1, 2, 3].map((i) => driftOf(i, 1).photo)).toEqual([60, 140, 220, 60])
    expect(driftOf(1, 0.5)).toEqual({ photo: 70, caption: -35 })
    expect(driftOf(2, 0)).toEqual({ photo: 0, caption: 0 })
  })
})

describe('parallax scroll layout', () => {
  it('each item carries its drift for the stylesheet', () => {
    renderLayout(ParallaxScroll, moments(2), PARALLAX_SCROLL_DEFAULTS)
    const items = screen.getAllByRole('listitem')
    expect(items.map((li) => li.style.getPropertyValue('--drift-photo'))).toEqual(['18', '42'])
  })

  it('the drift is a CSS scroll-driven animation, only where supported and wanted; no scroll handler', () => {
    expect(SCSS).toMatch(/@supports \(animation-timeline: view\(\)\) \{\s*@media \(prefers-reduced-motion: no-preference\)/)
    expect(SCSS).toContain('animation-timeline: view();')
    const add = vi.spyOn(EventTarget.prototype, 'addEventListener')
    const { container } = renderLayout(ParallaxScroll, moments(3), PARALLAX_SCROLL_DEFAULTS)
    // React's own delegated listener on its root container aside, nobody listens to scroll
    const ours = add.mock.calls.filter(([type], i) => type === 'scroll' && add.mock.contexts[i] !== container)
    expect(ours).toEqual([])
  })

  it('under reduced motion nothing drifts', () => {
    preferReducedMotion()
    renderLayout(ParallaxScroll, moments(2), PARALLAX_SCROLL_DEFAULTS)
    expect(screen.getAllByRole('listitem').map((li) => li.style.getPropertyValue('--drift-photo'))).toEqual(['0', '0'])
  })

  it('one Tab stop; the arrows step; a press opens the photo', () => {
    const { onOpenPhoto } = renderLayout(ParallaxScroll, moments(3), PARALLAX_SCROLL_DEFAULTS)
    focusOn(screen.getByRole('button', { name: 'Open Moment 1' }))
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(focusedName()).toBe('Open Moment 3')
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(2)
  })

  it('finishes once at its end', () => {
    const { onFinished } = renderLayout(ParallaxScroll, moments(2), PARALLAX_SCROLL_DEFAULTS)
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('an empty chapter finishes at once', () => {
    expect(renderLayout(ParallaxScroll, [], PARALLAX_SCROLL_DEFAULTS).onFinished).toHaveBeenCalledTimes(1)
  })
})
