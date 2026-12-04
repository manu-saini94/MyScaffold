// @vitest-environment jsdom
import { useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { LIVE_THUMB_CAP, useLiveSlot } from './liveSlots'

/** A stand-in IntersectionObserver the test drives: one per observed card. */
const observers = new Map<Element, (entries: Partial<IntersectionObserverEntry>[]) => void>()
class StubObserver {
  constructor(private readonly callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {}
  observe(el: Element) {
    observers.set(el, this.callback)
  }
  disconnect() {}
}

const show = (el: Element, onScreen: boolean) => act(() => observers.get(el)!([{ isIntersecting: onScreen, target: el }]))

function Card({ i }: { i: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const live = useLiveSlot(ref)
  return <div ref={ref} data-card={i} data-live={live ? '' : undefined} />
}

const cards = () => [...document.querySelectorAll<HTMLElement>('[data-card]')]
const live = () => cards().filter((c) => c.hasAttribute('data-live')).map((c) => Number(c.dataset.card))

beforeEach(() => {
  observers.clear()
  vi.stubGlobal('IntersectionObserver', StubObserver)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('useLiveSlot', () => {
  it('caps the live miniatures at 8', () => {
    expect(LIVE_THUMB_CAP).toBe(8)
  })

  it('of 10 cards on screen exactly 8 go live; one leaving hands its slot to the first card waiting', () => {
    render(
      <>
        {Array.from({ length: 10 }, (_, i) => (
          <Card key={i} i={i} />
        ))}
      </>,
    )
    expect(live()).toEqual([])
    for (const card of cards()) show(card, true)
    expect(live()).toEqual([0, 1, 2, 3, 4, 5, 6, 7])

    show(cards()[0]!, false)
    expect(live()).toEqual([1, 2, 3, 4, 5, 6, 7, 8])

    // back on screen it waits its turn behind card 9
    show(cards()[0]!, true)
    show(cards()[1]!, false)
    expect(live()).toEqual([2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('unmounting a live card frees its slot', () => {
    const view = render(
      <>
        {Array.from({ length: 9 }, (_, i) => (
          <Card key={i} i={i} />
        ))}
      </>,
    )
    for (const card of cards()) show(card, true)
    expect(live()).toHaveLength(8)
    view.rerender(
      <>
        {Array.from({ length: 9 }, (_, i) => (i === 0 ? null : <Card key={i} i={i} />))}
      </>,
    )
    expect(live()).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })
})
