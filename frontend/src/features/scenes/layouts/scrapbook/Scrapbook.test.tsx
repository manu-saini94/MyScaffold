// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { installDomStubs, showAll } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import Scrapbook, { printLook } from './index'
import { SCRAPBOOK_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('scrapbook prints', () => {
  it('lean within the tilt param, the same way every visit', () => {
    for (const id of ['m1', 'm2', 'm3', 'm4', 'm5']) {
      const look = printLook(id, 6)
      expect(Math.abs(look.tilt)).toBeLessThanOrEqual(6)
      expect(printLook(id, 6)).toEqual(look)
    }
    expect(printLook('m1', 0).tilt).toBe(0)
  })
})

describe('scrapbook layout', () => {
  it('tapes each print, writes its caption, and doodles only when asked', () => {
    const { container } = renderLayout(Scrapbook, moments(8), SCRAPBOOK_DEFAULTS)
    expect(screen.getByText('Moment 3')).toBeTruthy()
    expect(container.querySelectorAll('[class*="tape"]')).toHaveLength(8)
    expect(container.querySelectorAll('svg').length).toBeGreaterThan(0)
    cleanup()
    const plain = renderLayout(Scrapbook, moments(8), { ...SCRAPBOOK_DEFAULTS, doodles: false, tape: false })
    expect(plain.container.querySelectorAll('svg')).toHaveLength(0)
    expect(plain.container.querySelectorAll('[class*="tape"]')).toHaveLength(0)
  })

  it('is one Tab stop; the arrows step in story order; a press opens the print', () => {
    const { onOpenPhoto } = renderLayout(Scrapbook, moments(4), SCRAPBOOK_DEFAULTS)
    expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0)).toHaveLength(1)
    focusOn(screen.getByRole('button', { name: 'Open Moment 2' }))
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(focusedName()).toBe('Open Moment 4')
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(3)
  })

  it('finishes once at the end of the page', () => {
    const { onFinished } = renderLayout(Scrapbook, moments(2), SCRAPBOOK_DEFAULTS)
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('reduced motion: no entrance movement, and the stylesheet stops the wobble', () => {
    preferReducedMotion()
    renderLayout(Scrapbook, moments(1), SCRAPBOOK_DEFAULTS)
    expect((screen.getByRole('listitem') as HTMLElement).style.transform).toBe('')
    const scss = readFileSync(resolve(process.cwd(), 'src/features/scenes/layouts/scrapbook/Scrapbook.module.scss'), 'utf8')
    expect(scss).toMatch(/@include reduced-motion \{\s*transition: none;\s*&:hover,\s*&:focus-visible \{\s*animation: none;/)
  })

  it('an empty chapter finishes at once', () => {
    expect(renderLayout(Scrapbook, [], SCRAPBOOK_DEFAULTS).onFinished).toHaveBeenCalledTimes(1)
  })
})
