/** Pure geometry of the heart mosaic: a heart curve as a mask over a square grid of cells. */

/** Inside the heart curve (x² + y² − 1)³ − x²y³ ≤ 0 (y up), which spans about x ∈ [−1.14, 1.14], y ∈ [−1, 1.25]. */
export function insideHeart(x: number, y: number): boolean {
  const a = x * x + y * y - 1
  return a * a * a - x * x * y * y * y <= 0
}

export interface HeartGrid {
  /** Cells across and down (the grid is square). */
  size: number
  /** The cells inside the heart, in reading order (row by row, left to right). */
  cells: { col: number; row: number }[]
}

const X0 = -1.2
const X1 = 1.2
const Y0 = 1.3
const Y1 = -1.08
/** Below this the grid is too coarse to read as a heart: small chapters get spare tiles instead. */
export const MIN_SIZE = 6
const MAX_SIZE = 40

/** The cells of a `size` x `size` grid whose centres fall inside the heart, in reading order. */
export function heartCells(size: number): { col: number; row: number }[] {
  const cells: { col: number; row: number }[] = []
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const x = X0 + ((col + 0.5) / size) * (X1 - X0)
      const y = Y0 + ((row + 0.5) / size) * (Y1 - Y0)
      if (insideHeart(x, y)) cells.push({ col, row })
    }
  }
  return cells
}

/**
 * Which cells the `count` photos take: spread evenly over the heart, in reading order, so a small chapter still draws
 * the whole shape (the cells between stay as spare tiles).
 */
export function spreadOver(cells: number, count: number): number[] {
  if (count >= cells) return Array.from({ length: cells }, (_, k) => k)
  return Array.from({ length: count }, (_, k) => Math.floor(((k + 0.5) * cells) / count))
}

/** The smallest square grid whose heart holds at least `count` photos (at most MAX_SIZE across). */
export function heartGrid(count: number): HeartGrid {
  for (let size = MIN_SIZE; size < MAX_SIZE; size++) {
    const cells = heartCells(size)
    if (cells.length >= count) return { size, cells }
  }
  return { size: MAX_SIZE, cells: heartCells(MAX_SIZE) }
}
