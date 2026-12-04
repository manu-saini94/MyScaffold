import type { ReactNode } from 'react'

/** The frame's inks: custom properties LiveWallpaper writes from the catalogue for the mode. */
export const INK = {
  bloom: 'var(--wp-bloom)',
  bloom2: 'var(--wp-bloom-2)',
  line: 'var(--wp-line)',
  heart: 'var(--wp-heart)',
  leaf: 'var(--wp-leaf)',
  stem: 'var(--wp-stem)',
  glow: 'var(--wp-glow)',
} as const

export type Ink = (typeof INK)[keyof typeof INK]

export const ROUND = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const

/** An SVG transform: move to (x, y), turn by `r` degrees, scale by `s`. */
export const at = (x: number, y: number, r = 0, s = 1): string => `translate(${x} ${y}) rotate(${r}) scale(${s})`

/** A motif placed at (x, y), turned and scaled. */
export function Put({ x, y, r = 0, s = 1, children }: { x: number; y: number; r?: number; s?: number; children: ReactNode }) {
  return <g transform={at(x, y, r, s)}>{children}</g>
}

/** A stem, vine, string or branch: a stroked path. */
export function Stem({ d, w = 2, ink = INK.stem, opacity }: { d: string; w?: number; ink?: string; opacity?: number }) {
  return <path d={d} fill="none" stroke={ink} strokeWidth={w} opacity={opacity} {...ROUND} />
}

/** `n` copies of `children`, turned evenly around the origin (petals, rays), starting at `from` degrees. */
export function Ring({ n, from = 0, children }: { n: number; from?: number; children: ReactNode }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`rotate(${from + (i * 360) / n})`}>
          {children}
        </g>
      ))}
    </>
  )
}

type Point = readonly [number, number]

/** `n` points spread evenly in t along the quadratic curve from `a` through control `c` to `b` (ends included). */
export function along(a: Point, c: Point, b: Point, n: number): Point[] {
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1)
    const u = 1 - t
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]] as const
  })
}

/** Draws `children` twice: as is, and mirrored across the corner's diagonal (the top edge's art onto the side). */
export function Diagonal({ children }: { children: ReactNode }) {
  return (
    <>
      <g>{children}</g>
      <g transform="matrix(0 1 1 0 0 0)">{children}</g>
    </>
  )
}
