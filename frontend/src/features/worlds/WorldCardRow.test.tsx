// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { WorldCardRow } from './WorldCardRow'
import { renderWithStore, setupDom, testWorld } from './test-support'

const WORLDS = [testWorld('a'), testWorld('b', { source: 'our-firsts' }), testWorld('c', { source: 'our-forever' })]

let fetched: string[]

beforeEach(() => {
  setupDom()
  fetched = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      fetched.push(new URL(req.url).pathname)
      return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } })
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const card = (name: string) => screen.getByRole('button', { name: new RegExp(`World ${name}`) })

function setup(over: { disabled?: boolean } = {}) {
  const onSelect = vi.fn()
  renderWithStore(<WorldCardRow worlds={WORLDS} currentId="a" onSelect={onSelect} {...over} />)
  return onSelect
}

describe('WorldCardRow', () => {
  it('is one tab stop on the current world; arrows, Home and End move the focus and wrap', () => {
    setup()
    expect(card('a').getAttribute('aria-current')).toBe('true')
    expect(WORLDS.map((w) => card(w.id).tabIndex)).toEqual([0, -1, -1])

    fireEvent.keyDown(card('a'), { key: 'ArrowRight' })
    expect(document.activeElement).toBe(card('b'))
    expect(card('b').tabIndex).toBe(0)
    expect(card('a').tabIndex).toBe(-1)

    fireEvent.keyDown(card('b'), { key: 'End' })
    expect(document.activeElement).toBe(card('c'))
    fireEvent.keyDown(card('c'), { key: 'ArrowRight' })
    expect(document.activeElement).toBe(card('a'))
    fireEvent.keyDown(card('a'), { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(card('c'))
    fireEvent.keyDown(card('c'), { key: 'Home' })
    expect(document.activeElement).toBe(card('a'))
  })

  it('moves the tab stop to the world on screen when it changes', () => {
    const onSelect = vi.fn()
    const view = renderWithStore(<WorldCardRow worlds={WORLDS} currentId="a" onSelect={onSelect} />)
    view.rerender(<WorldCardRow worlds={WORLDS} currentId="c" onSelect={onSelect} />)
    expect(WORLDS.map((w) => card(w.id).tabIndex)).toEqual([-1, -1, 0])
  })

  it('keeps the arrows to itself so the journey does not also change world', () => {
    setup()
    const outer = vi.fn()
    window.addEventListener('keydown', outer)
    fireEvent.keyDown(card('a'), { key: 'ArrowRight' })
    window.removeEventListener('keydown', outer)
    expect(outer).not.toHaveBeenCalled()
  })

  it('opens a world with its card rect as the origin; not the current one, not while disabled', () => {
    const onSelect = setup()
    fireEvent.click(card('a'))
    expect(onSelect).not.toHaveBeenCalled()
    fireEvent.click(card('b'))
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect.mock.calls[0]![0].id).toBe('b')
    expect(onSelect.mock.calls[0]![1]).toHaveProperty('width')
    cleanup()

    const blocked = setup({ disabled: true })
    fireEvent.click(card('b'))
    expect(blocked).not.toHaveBeenCalled()
  })

  it('prefetches a world on hover and on focus; a world without a source fetches nothing', async () => {
    setup()
    fireEvent.pointerEnter(card('a'))
    fireEvent.focus(card('a'))
    fireEvent.pointerEnter(card('b'))
    await waitFor(() => expect(fetched).toContain('/api/worlds/our-firsts'))
    fireEvent.focus(card('c'))
    await waitFor(() => expect(fetched).toContain('/api/worlds/our-forever'))
    expect(fetched).toHaveLength(2)
  })
})
