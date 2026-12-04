// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { installDomStubs, moment, showAll } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import Magazine, { leadText } from './index'
import { MAGAZINE_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('magazine lead', () => {
  it('is the note, else when and where, else nothing', () => {
    expect(leadText({ ...moment(1), note: ' A sample note. ' })).toBe('A sample note.')
    expect(leadText({ ...moment(1), happenedOn: '2021-07-14', place: 'Sample place' }, 'en-GB')).toBe('On 14 July 2021, at Sample place.')
    expect(leadText({ ...moment(1), happenedOn: '2021-07-14' }, 'en-GB')).toBe('On 14 July 2021.')
    expect(leadText({ ...moment(1), place: 'Sample place' })).toBe('At Sample place.')
    expect(leadText(moment(1))).toBeNull()
  })
})

describe('magazine layout', () => {
  it('spreads of perSpread photos, each led by a pull-quote of its lead caption, alternating sides', () => {
    const { container } = renderLayout(Magazine, moments(5), MAGAZINE_DEFAULTS)
    const spreads = screen.getAllByRole('article')
    expect(spreads).toHaveLength(2)
    expect([...container.querySelectorAll('blockquote')].map((q) => q.textContent)).toEqual(['Moment 1', 'Moment 4'])
    expect(spreads.map((s) => s.hasAttribute('data-flip'))).toEqual([false, true])
    expect(container.querySelector('[data-drop-cap]')).not.toBeNull()
  })

  it('the pull-quote is hidden from assistive tech (the photo label reads the caption), and wide column counts narrow on small screens', () => {
    const { container } = renderLayout(Magazine, moments(3), { ...MAGAZINE_DEFAULTS, columns: 5 })
    expect(container.querySelector('blockquote')!.getAttribute('aria-hidden')).toBe('true')
    const root = container.firstElementChild as HTMLElement
    expect(root.style.getPropertyValue('--layout-columns')).toBe('5')
    expect(root.style.getPropertyValue('--layout-columns-narrow')).toBe('3')
  })

  it('no drop cap when the param is off', () => {
    const { container } = renderLayout(Magazine, moments(2), { ...MAGAZINE_DEFAULTS, dropCap: false })
    expect(container.querySelector('[data-drop-cap]')).toBeNull()
  })

  it('is one Tab stop; the arrows step through every photo across spreads; a press opens it', () => {
    const { onOpenPhoto } = renderLayout(Magazine, moments(5), MAGAZINE_DEFAULTS)
    expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0)).toHaveLength(1)
    focusOn(screen.getByRole('button', { name: 'Open Moment 3' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe('Open Moment 4')
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(3)
  })

  it('finishes once at the last spread', () => {
    const { onFinished } = renderLayout(Magazine, moments(3), MAGAZINE_DEFAULTS)
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('under reduced motion a spread appears without moving', () => {
    renderLayout(Magazine, moments(1), { ...MAGAZINE_DEFAULTS, entranceAnimation: 'rise' })
    expect((screen.getByRole('article') as HTMLElement).style.transform).toContain('translateY(28px)')
    cleanup()
    preferReducedMotion()
    const { container } = renderLayout(Magazine, moments(1), { ...MAGAZINE_DEFAULTS, entranceAnimation: 'rise' })
    expect((screen.getByRole('article') as HTMLElement).style.transform).toBe('')
    expect(container.querySelector('[data-reduced]')).not.toBeNull()
  })

  it('an empty chapter finishes at once', () => {
    expect(renderLayout(Magazine, [], MAGAZINE_DEFAULTS).onFinished).toHaveBeenCalledTimes(1)
  })
})
