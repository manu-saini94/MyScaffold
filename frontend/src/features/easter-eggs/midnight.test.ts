// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { bootThemeLayers, choosePalette, chooseMode } from '../../themes/layers'
import { PALETTE_TOKENS } from '../../themes/palettes'
import { isMidnight, MIDNIGHT_KEY, restoreMidnight, setMidnight, toggleMidnight } from './midnight'

const root = document.documentElement
const meta = () => document.head.querySelector('meta[name="theme-color"]')!.getAttribute('content')

beforeEach(() => {
  localStorage.clear()
  document.head.innerHTML = '<meta name="theme-color" content="#ffffff">'
  bootThemeLayers()
})

describe('midnight palette layer', () => {
  it('shows data-palette="midnight" and returns to the chosen palette when turned off', () => {
    choosePalette('love')
    chooseMode('dark')
    setMidnight(true)
    expect(root.dataset.palette).toBe('midnight')
    expect(root.dataset.midnight).toBeUndefined()
    expect(meta()).toBe(PALETTE_TOKENS.midnight.dark.tokens.bg)
    expect(localStorage.getItem(MIDNIGHT_KEY)).toBe('true')

    setMidnight(false)
    expect(root.dataset.palette).toBe('love')
    expect(root.dataset.mode).toBe('dark')
    expect(meta()).toBe(PALETTE_TOKENS.love.dark.tokens.bg)
    expect(localStorage.getItem(MIDNIGHT_KEY)).toBeNull()
  })

  it('restores a stored midnight choice, and toggles back', () => {
    localStorage.setItem(MIDNIGHT_KEY, 'true')
    restoreMidnight()
    expect(isMidnight()).toBe(true)
    expect(root.dataset.palette).toBe('midnight')
    expect(toggleMidnight()).toBe(false)
    expect(root.dataset.palette).toBe('royal')
  })

  it('is picked up by boot (pre-paint parity)', () => {
    localStorage.setItem(MIDNIGHT_KEY, 'true')
    bootThemeLayers()
    expect(root.dataset.palette).toBe('midnight')
  })
})
