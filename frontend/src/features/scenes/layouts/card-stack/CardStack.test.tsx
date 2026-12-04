// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { installDomStubs } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import { endSwipe, swipeStep } from '../shared/layoutKit'
import CardStack, { deckOf } from './index'
import { CARD_STACK_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const counter = () => screen.getByText(/ of \d+$/).textContent
const deck = () => screen.getByRole('region', { name: 'Photos' })
/** The top card: the one focusable photo button (cards under it are hidden from assistive tech). */
const top = () => screen.getAllByRole('button', { name: /^Open / }).find((b) => b.dataset.top !== undefined)!

describe('card stack maths', () => {
  it('a drag far or fast enough moves a card: left for the next, right for the one before', () => {
    expect(swipeStep(-120, 0)).toBe(1)
    expect(swipeStep(120, 0)).toBe(-1)
    expect(swipeStep(-10, -800)).toBe(1)
    expect(swipeStep(30, 100)).toBe(0)
  })

  it('the drag-end handler steps by the drag and clears the drag flag a frame later', () => {
    const frames: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
    const dragged = { current: true }
    const onStep = vi.fn()
    const end = (info: { offset: { x: number }; velocity: { x: number } }) => endSwipe(info, dragged, onStep)
    end({ offset: { x: -140 }, velocity: { x: 0 } })
    expect(onStep).toHaveBeenLastCalledWith(1)
    end({ offset: { x: 0 }, velocity: { x: 900 } })
    expect(onStep).toHaveBeenLastCalledWith(-1)
    end({ offset: { x: 20 }, velocity: { x: 10 } })
    expect(onStep).toHaveBeenCalledTimes(2) // a small drag springs back
    expect(dragged.current).toBe(true) // the click that ends the drag is still ignored
    frames.forEach((f) => f(0))
    expect(dragged.current).toBe(false)
  })

  it('the deck is the current card and up to visible - 1 under it', () => {
    expect(deckOf(0, 10, 3)).toEqual([0, 1, 2])
    expect(deckOf(8, 10, 3)).toEqual([8, 9])
    expect(deckOf(9, 10, 1)).toEqual([9])
  })
})

describe('card stack layout', () => {
  it('mounts only the visible cards, the top one the only Tab stop', () => {
    renderLayout(CardStack, moments(6), CARD_STACK_DEFAULTS)
    expect(screen.getAllByRole('img', { hidden: true })).toHaveLength(3)
    expect(top().getAttribute('aria-label')).toBe('Open Moment 1')
    expect(top().tabIndex).toBe(0)
    expect(screen.getAllByRole('button', { hidden: true }).filter((b) => b.tabIndex === 0 && b.dataset.top === undefined && /^Open /.test(b.getAttribute('aria-label') ?? ''))).toHaveLength(0)
  })

  it('the arrow keys and buttons move through the deck; the keyboard focus follows the top card', () => {
    renderLayout(CardStack, moments(4), CARD_STACK_DEFAULTS)
    focusOn(top())
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(counter()).toBe('2 of 4')
    expect(focusedName()).toBe('Open Moment 2')
    fireEvent.click(screen.getByRole('button', { name: 'Previous card' }))
    expect(counter()).toBe('1 of 4')
    fireEvent.keyDown(deck(), { key: 'End' })
    expect(counter()).toBe('4 of 4')
  })

  it('a press on the top card opens it', () => {
    const { onOpenPhoto } = renderLayout(CardStack, moments(3), CARD_STACK_DEFAULTS)
    fireEvent.click(screen.getByRole('button', { name: 'Next card' }))
    fireEvent.click(top())
    expect(onOpenPhoto).toHaveBeenCalledWith(1)
  })

  it('finishes once, on the last card', () => {
    const { onFinished } = renderLayout(CardStack, moments(2), CARD_STACK_DEFAULTS)
    expect(onFinished).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Next card' }))
    expect(onFinished).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Previous card' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next card' }))
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('the cards under the top one fan out; under reduced motion they lie flat', () => {
    const fanned = renderLayout(CardStack, moments(3), CARD_STACK_DEFAULTS)
    const under = fanned.container.querySelector<HTMLElement>('[data-index="1"]')!
    expect(under.getAttribute('aria-hidden')).toBe('true')
    expect(under.style.transform).toMatch(/rotate\(2deg\)/)
    cleanup()
    preferReducedMotion()
    const { container } = renderLayout(CardStack, moments(3), CARD_STACK_DEFAULTS)
    const flat = container.querySelector<HTMLElement>('[data-index="1"]')!
    expect(flat.style.transform).not.toMatch(/rotate/)
    expect(container.querySelector('[data-reduced]')).not.toBeNull()
  })

  it('the Next button keeps the focus on the last card (aria-disabled, not disabled)', () => {
    renderLayout(CardStack, moments(2), CARD_STACK_DEFAULTS)
    const next = screen.getByRole('button', { name: 'Next card' })
    focusOn(next)
    fireEvent.click(next)
    expect(counter()).toBe('2 of 2')
    expect(document.activeElement).toBe(next)
    expect(next.getAttribute('aria-disabled')).toBe('true')
  })

  it('a single card is already the end', () => {
    const { onFinished } = renderLayout(CardStack, moments(1), CARD_STACK_DEFAULTS)
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('an empty chapter finishes at once', () => {
    const { onFinished } = renderLayout(CardStack, [], CARD_STACK_DEFAULTS)
    expect(onFinished).toHaveBeenCalledTimes(1)
  })
})
