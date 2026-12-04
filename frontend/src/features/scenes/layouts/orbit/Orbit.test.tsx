// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { installDomStubs, showAll } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import Orbit, { planOrbit } from './index'
import { ORBIT_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const stage = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-playing]')!

describe('orbit plan', () => {
  it('the first favourite is the centre; the others go round in story order, inner ring first', () => {
    const list = moments(9)
    list[3] = { ...list[3]!, favourite: true }
    const plan = planOrbit(list, 2, false)
    expect(plan.hero).toBe(3)
    expect(plan.rings.map((r) => r.map((p) => p.index))).toEqual([[0, 1, 2, 4, 5, 6], [7, 8]])
    expect(plan.rings[0]!.map((p) => p.angle)).toEqual([0, 60, 120, 180, 240, 300])
    expect(plan.rest).toEqual([])
  })

  it('caps the rings (the decode cap): the rest wait in a row below; a phone gets one smaller ring', () => {
    expect(planOrbit(moments(22), 2, false).rest).toEqual([19, 20, 21])
    expect(planOrbit(moments(12), 1, false).rings).toHaveLength(1)
    const phone = planOrbit(moments(12), 2, true)
    expect(phone.rings.map((r) => r.length)).toEqual([8])
    expect(phone.rest).toEqual([9, 10, 11])
  })
})

describe('orbit layout', () => {
  it('turns until paused by its button, and holds while hovered', () => {
    const { container } = renderLayout(Orbit, moments(6), ORBIT_DEFAULTS)
    expect(stage(container).dataset.playing).toBe('true')
    expect(stage(container).style.getPropertyValue('--orbit-dur')).toBe('120s')
    fireEvent.pointerEnter(stage(container))
    expect(stage(container).dataset.playing).toBe('false')
    fireEvent.pointerLeave(stage(container))
    const pause = screen.getByRole('button', { name: 'Pause the orbit' })
    fireEvent.click(pause)
    expect(pause.getAttribute('aria-pressed')).toBe('true')
    expect(stage(container).dataset.playing).toBe('false')
  })

  it('holds behind the lightbox', () => {
    const { container, setPaused } = renderLayout(Orbit, moments(6), ORBIT_DEFAULTS, true)
    expect(stage(container).dataset.playing).toBe('false')
    setPaused(false)
    expect(stage(container).dataset.playing).toBe('true')
  })

  it('centre first, then the ring in story order: one Tab stop, the arrows step, a press opens', () => {
    const { onOpenPhoto } = renderLayout(Orbit, moments(5), ORBIT_DEFAULTS)
    expect(screen.getAllByRole('button', { name: /^Open/ }).filter((b) => b.tabIndex === 0).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Open Moment 1',
    ])
    focusOn(screen.getByRole('button', { name: 'Open Moment 1' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe('Open Moment 2')
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(1)
  })

  it('reduced motion, or speed 0: the photos sit still and there is nothing to pause', () => {
    preferReducedMotion()
    const still = renderLayout(Orbit, moments(6), ORBIT_DEFAULTS)
    expect(stage(still.container).hasAttribute('data-moving')).toBe(false)
    expect(screen.queryByRole('button', { name: 'Pause the orbit' })).toBeNull()
    cleanup()
    installDomStubs()
    const stopped = renderLayout(Orbit, moments(6), { ...ORBIT_DEFAULTS, speed: 0 })
    expect(stage(stopped.container).hasAttribute('data-moving')).toBe(false)
    expect(screen.queryByRole('button', { name: 'Pause the orbit' })).toBeNull()
  })

  it('finishes once below the orbit', () => {
    const { onFinished } = renderLayout(Orbit, moments(4), ORBIT_DEFAULTS)
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('an empty chapter finishes at once', () => {
    expect(renderLayout(Orbit, [], ORBIT_DEFAULTS).onFinished).toHaveBeenCalledTimes(1)
  })
})
