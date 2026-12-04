// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { useNarrowViewport, usePhoneWidth } from './useNarrowViewport'

afterEach(() => cleanup())

function Probe({ n }: { n: number }) {
  return <span data-n={n}>{`${useNarrowViewport()} ${usePhoneWidth()}`}</span>
}

describe('viewport queries', () => {
  it('subscribe once per query, not again on every render', () => {
    const add = vi.fn()
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: add, removeEventListener: vi.fn() }))
    const view = render(<Probe n={0} />)
    for (let n = 1; n < 4; n++) view.rerender(<Probe n={n} />)
    expect(add).toHaveBeenCalledTimes(2)
  })
})
