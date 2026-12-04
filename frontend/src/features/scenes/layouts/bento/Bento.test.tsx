// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { installDomStubs, showAll } from '../../../world/test-support'
import { focusedName, focusOn, moments, preferReducedMotion, renderLayout } from '../shared/testSupport'
import Bento, { bentoTiles, heroIndex, placeTiles } from './index'
import { BENTO_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('bento tiles', () => {
  it('the hero is the first favourite, else the first photo', () => {
    const list = moments(4)
    expect(heroIndex(list)).toBe(0)
    list[2] = { ...list[2]!, favourite: true }
    expect(heroIndex(list)).toBe(2)
  })

  it('feature-first: one hero tile, then the rhythm; mosaic has no hero', () => {
    const list = moments(7)
    expect(bentoTiles(list, 'feature-first')).toEqual(['hero', 'small', 'tall', 'small', 'small', 'wide', 'small'])
    expect(bentoTiles(list, 'mosaic')).toEqual(['tall', 'small', 'wide', 'small', 'small', 'tall', 'small'])
  })
})

describe('bento placement', () => {
  const order = (cells: { col: number; row: number }[]) => cells.map((c) => c.row * 100 + c.col)

  it.each([2, 3, 4, 6])('in %i columns every tile starts after the one before it (reading order is story order)', (cols) => {
    const tiles = bentoTiles(moments(17), 'feature-first')
    const cells = placeTiles(tiles, cols)
    const starts = order(cells)
    expect(starts).toEqual([...starts].sort((a, b) => a - b))
    expect(new Set(starts).size).toBe(starts.length)
  })

  it('leaves no hole before the last tile: a tile that cannot fit where it falls is shrunk', () => {
    const cells = placeTiles(bentoTiles(moments(12), 'mosaic'), 4)
    const rows = Math.max(...cells.map((c) => c.row + c.h))
    const used = new Set(cells.flatMap((c) => Array.from({ length: c.w * c.h }, (_, k) => `${c.row + Math.floor(k / c.w)}:${c.col + (k % c.w)}`)))
    const last = cells.at(-1)!
    const holes = Array.from({ length: rows * 4 }, (_, k) => [Math.floor(k / 4), k % 4] as const).filter(
      ([r, c]) => !used.has(`${r}:${c}`) && r * 100 + c < last.row * 100 + last.col,
    )
    expect(holes).toEqual([])
  })

  it('places the hero 2x2 at the start, and nothing wider than the grid', () => {
    expect(placeTiles(['hero', 'small', 'wide'], 4)[0]).toEqual({ col: 0, row: 0, w: 2, h: 2 })
    expect(placeTiles(['wide', 'wide'], 1).map((c) => c.w)).toEqual([1, 1])
  })
})

describe('bento layout', () => {
  it('each tile is placed explicitly on the grid (no dense packing)', () => {
    renderLayout(Bento, moments(3), BENTO_DEFAULTS)
    const styles = screen.getAllByRole('listitem').map((li) => [li.style.gridColumn, li.style.gridRow])
    expect(styles[0]).toEqual(['1 / span 2', '1 / span 2'])
    expect(styles.every(([c, r]) => c !== '' && r !== '')).toBe(true)
  })

  it('tiles keep story order in the DOM, with their sizes as data', () => {
    renderLayout(Bento, moments(3), BENTO_DEFAULTS)
    expect(screen.getAllByRole('listitem').map((t) => t.dataset.tile)).toEqual(['hero', 'small', 'tall'])
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Open Moment 1', 'Open Moment 2', 'Open Moment 3'])
  })

  it('is one Tab stop; the arrows step in story order; a press opens the photo', () => {
    const { onOpenPhoto } = renderLayout(Bento, moments(4), BENTO_DEFAULTS)
    expect(screen.getAllByRole('button').filter((b) => b.tabIndex === 0)).toHaveLength(1)
    focusOn(screen.getByRole('button', { name: 'Open Moment 1' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe('Open Moment 3')
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(2)
  })

  it('finishes once, and loads lazily after the first five', () => {
    const { onFinished } = renderLayout(Bento, moments(7), BENTO_DEFAULTS)
    const loading = (screen.getAllByRole('img') as HTMLImageElement[]).map((i) => i.getAttribute('loading'))
    expect(loading).toEqual(['eager', 'eager', 'eager', 'eager', 'eager', 'lazy', 'lazy'])
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('under reduced motion the tiles fade without moving', () => {
    renderLayout(Bento, moments(1), BENTO_DEFAULTS)
    expect((screen.getByRole('listitem') as HTMLElement).style.transform).toContain('translateY(28px)')
    cleanup()
    preferReducedMotion()
    renderLayout(Bento, moments(1), BENTO_DEFAULTS)
    expect((screen.getByRole('listitem') as HTMLElement).style.transform).toBe('')
  })

  it('an empty chapter finishes at once', () => {
    expect(renderLayout(Bento, [], BENTO_DEFAULTS).onFinished).toHaveBeenCalledTimes(1)
  })
})
