import { describe, expect, it } from 'vitest'
import { heartCells, heartGrid, insideHeart, MIN_SIZE, spreadOver } from './heart'

describe('heart mask', () => {
  it('the curve holds its centre and lobes, not its corners or the notch above the middle', () => {
    expect(insideHeart(0, 0)).toBe(true)
    expect(insideHeart(-0.6, 0.6)).toBe(true)
    expect(insideHeart(0.6, 0.6)).toBe(true)
    expect(insideHeart(0, 1.15)).toBe(false)
    expect(insideHeart(-1.1, -0.9)).toBe(false)
  })

  it.each([8, 20, 45])('the smallest grid that holds %i photos', (n) => {
    const grid = heartGrid(n)
    expect(grid.cells.length).toBeGreaterThanOrEqual(n)
    expect(grid.size).toBeGreaterThanOrEqual(MIN_SIZE)
    if (grid.size > MIN_SIZE) expect(heartCells(grid.size - 1).length).toBeLessThan(n) // one size smaller would not hold them
  })

  it('is symmetric left to right, and its cells come in reading order', () => {
    const { size, cells } = heartGrid(30)
    const key = (c: number, r: number) => `${c}:${r}`
    const set = new Set(cells.map((c) => key(c.col, c.row)))
    expect(cells.every((c) => set.has(key(size - 1 - c.col, c.row)))).toBe(true)
    const order = cells.map((c) => c.row * size + c.col)
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  it('a few photos spread evenly over the heart, in reading order, without sharing a cell', () => {
    expect(spreadOver(10, 4)).toEqual([1, 3, 6, 8])
    expect(spreadOver(5, 5)).toEqual([0, 1, 2, 3, 4])
    const taken = spreadOver(26, 10)
    expect(new Set(taken).size).toBe(10)
    expect(taken).toEqual([...taken].sort((a, b) => a - b))
  })

  it('the bottom point is narrower than the lobes', () => {
    const { size, cells } = heartGrid(40)
    const widthOf = (row: number) => cells.filter((c) => c.row === row).length
    const rows = [...new Set(cells.map((c) => c.row))]
    expect(widthOf(rows.at(-1)!)).toBeLessThan(widthOf(rows[Math.floor(rows.length / 3)]!))
    expect(size).toBeGreaterThan(MIN_SIZE)
  })
})
