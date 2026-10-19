// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { bootThemeLayers, chooseMode } from '../../themes/layers'
import { MIDNIGHT_TOKENS, SITE_TOKENS } from '../../themes/siteTokens'
import { isMidnight, MIDNIGHT_KEY, restoreMidnight, setMidnight, toggleMidnight } from './midnight'

const root = document.documentElement
const meta = () => document.head.querySelector('meta[name="theme-color"]')!.getAttribute('content')

beforeEach(() => {
  localStorage.clear()
  document.head.innerHTML = '<meta name="theme-color" content="#ffffff">'
  bootThemeLayers()
})

describe('midnight override', () => {
  it('sets data-midnight with the midnight tokens and returns to the site theme when turned off', () => {
    chooseMode('dark')
    setMidnight(true)
    expect(root.dataset.midnight).toBe('true')
    expect(root.dataset.palette).toBeUndefined()
    expect(meta()).toBe(MIDNIGHT_TOKENS.dark.tokens.bg)
    expect(localStorage.getItem(MIDNIGHT_KEY)).toBe('true')

    setMidnight(false)
    expect(root.dataset.midnight).toBeUndefined()
    expect(root.dataset.mode).toBe('dark')
    expect(meta()).toBe(SITE_TOKENS.dark.tokens.bg)
    expect(localStorage.getItem(MIDNIGHT_KEY)).toBeNull()
  })

  it('restores a stored midnight choice, and toggles back', () => {
    localStorage.setItem(MIDNIGHT_KEY, 'true')
    restoreMidnight()
    expect(isMidnight()).toBe(true)
    expect(root.dataset.midnight).toBe('true')
    expect(toggleMidnight()).toBe(false)
    expect(root.dataset.midnight).toBeUndefined()
  })

  it('is picked up by boot (pre-paint parity)', () => {
    localStorage.setItem(MIDNIGHT_KEY, 'true')
    bootThemeLayers()
    expect(root.dataset.midnight).toBe('true')
  })
})
