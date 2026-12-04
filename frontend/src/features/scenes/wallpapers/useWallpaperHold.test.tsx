// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useWallpaperHold } from './useWallpaperHold'

function Probe({ paused = false, onHeld }: { paused?: boolean; onHeld: (held: boolean) => void }) {
  onHeld(useWallpaperHold(paused).held)
  return null
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('useWallpaperHold', () => {
  it('never listens to scroll: the wallpaper stays live while the page scrolls', () => {
    const add = vi.spyOn(document, 'addEventListener')
    const seen: boolean[] = []
    render(<Probe onHeld={(h) => seen.push(h)} />)
    act(() => {
      document.body.dispatchEvent(new Event('scroll'))
    })
    expect(add.mock.calls.filter(([type]) => type === 'scroll')).toHaveLength(0)
    expect(seen.every((h) => h === false)).toBe(true)
  })

  it('holds only while a transition pauses it', () => {
    const held: boolean[] = []
    const { rerender } = render(<Probe paused onHeld={(h) => held.push(h)} />)
    expect(held.at(-1)).toBe(true)
    rerender(<Probe onHeld={(h) => held.push(h)} />)
    expect(held.at(-1)).toBe(false)
  })
})
