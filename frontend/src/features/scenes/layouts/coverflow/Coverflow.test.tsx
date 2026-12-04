// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { installDomStubs } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import Coverflow, { coverPose, REACH } from './index'
import { COVERFLOW_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const counter = () => screen.getByText(/ of \d+$/).textContent
const shelf = () => screen.getByRole('region', { name: 'Photos' })
const press = (key: string, times = 1) => {
  for (let k = 0; k < times; k++) fireEvent.keyDown(shelf(), { key })
}

describe('coverflow poses', () => {
  it('the front cover faces out; side covers turn away by angle and sit back by depth', () => {
    expect(coverPose(0, 45, 200, false)).toEqual({ x: 0, rotateY: 0, z: 0, zIndex: 100 })
    expect(coverPose(1, 45, 200, false)).toEqual({ x: 55, rotateY: -45, z: -200, zIndex: 99 })
    expect(coverPose(-2, 45, 200, false)).toEqual({ x: -87, rotateY: 45, z: -270, zIndex: 98 })
  })

  it('reduced motion lays them flat in a row', () => {
    expect(coverPose(2, 45, 200, true)).toEqual({ x: 210, rotateY: 0, z: 0, zIndex: 98 })
  })
})

describe('coverflow layout', () => {
  it('mounts the front cover and at most REACH covers on each side', () => {
    renderLayout(Coverflow, moments(20), COVERFLOW_DEFAULTS)
    expect(screen.getAllByRole('img')).toHaveLength(REACH + 1)
    press('End')
    press('ArrowLeft', 5)
    expect(counter()).toBe('15 of 20')
    expect(screen.getAllByRole('img')).toHaveLength(2 * REACH + 1)
  })

  it('the covers fading out at the edge of reach cannot be pressed', () => {
    const { container } = renderLayout(Coverflow, moments(10), COVERFLOW_DEFAULTS)
    expect(container.querySelector<HTMLElement>(`[data-index="${REACH}"]`)!.style.pointerEvents).toBe('none')
    expect(container.querySelector<HTMLElement>(`[data-index="${REACH - 1}"]`)!.style.pointerEvents).toBe('')
  })

  it('the front cover is the one Tab stop and opens; a side cover comes to the front', () => {
    const { onOpenPhoto } = renderLayout(Coverflow, moments(5), COVERFLOW_DEFAULTS)
    const stops = screen.getAllByRole('button').filter((b) => b.tabIndex === 0 && b.dataset.index !== undefined)
    expect(stops.map((b) => b.getAttribute('aria-label'))).toEqual(['Open Moment 1'])
    fireEvent.click(screen.getByRole('button', { name: 'Show Moment 3' }))
    expect(counter()).toBe('3 of 5')
    fireEvent.click(screen.getByRole('button', { name: 'Open Moment 3' }))
    expect(onOpenPhoto).toHaveBeenCalledWith(2)
  })

  it('keys and buttons move along, and the keyboard focus follows the front cover', () => {
    renderLayout(Coverflow, moments(4), COVERFLOW_DEFAULTS)
    focusOn(screen.getByRole('button', { name: 'Open Moment 1' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe('Open Moment 2')
    fireEvent.click(screen.getByRole('button', { name: 'Next cover' }))
    expect(counter()).toBe('3 of 4')
  })

  it('finishes once on the last cover', () => {
    const { onFinished } = renderLayout(Coverflow, moments(2), COVERFLOW_DEFAULTS)
    expect(onFinished).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Next cover' }))
    fireEvent.click(screen.getByRole('button', { name: 'Previous cover' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next cover' }))
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('under reduced motion the side covers are not turned', () => {
    const turned = renderLayout(Coverflow, moments(3), COVERFLOW_DEFAULTS)
    expect(turned.container.querySelector<HTMLElement>('[data-index="1"]')!.style.transform).toMatch(/rotateY\(-45deg\)/)
    cleanup()
    preferReducedMotion()
    const { container } = renderLayout(Coverflow, moments(3), COVERFLOW_DEFAULTS)
    expect(container.querySelector<HTMLElement>('[data-index="1"]')!.style.transform).not.toMatch(/rotateY/)
    expect(container.querySelector('[data-reduced]')).not.toBeNull()
  })

  it('an empty chapter finishes at once', () => {
    expect(renderLayout(Coverflow, [], COVERFLOW_DEFAULTS).onFinished).toHaveBeenCalledTimes(1)
  })
})
