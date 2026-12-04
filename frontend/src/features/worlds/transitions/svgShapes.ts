/**
 * The svg-morph shapes, hand-authored in a 100-unit box centred on 0,0. Each is one move, the SAME ten cubic
 * segments and a close, drawn clockwise from its top, so any two morph by moving each number toward its partner
 * (no flubber, no resampling). Corners are cubics whose control points sit on the corner itself (the heart's dip and
 * point) or on the straight edge (the star).
 */
export const SHAPES = {
  heart:
    'M0 -22.5 C0 -22.5 1.3 -32.5 9.7 -38.7 C18.2 -44.9 32.9 -44.3 41.3 -35.6 C49.7 -26.9 49.7 -13.1 41.3 -1.8 C32.9 9.5 18.2 19.4 9.7 28.1 C1.3 36.8 0 43.5 0 43.5 C0 43.5 -1.3 36.8 -9.7 28.1 C-18.2 19.4 -32.9 9.5 -41.3 -1.8 C-49.7 -13.1 -49.7 -26.9 -41.3 -35.6 C-32.9 -44.3 -18.2 -44.9 -9.7 -38.7 C-1.3 -32.5 0 -22.5 0 -22.5 Z',
  star:
    'M0 -46 C4.1 -35 8.2 -24 12.3 -13 C24.1 -12.5 35.8 -12 47.6 -11.5 C38.4 -4.1 29.2 3.2 20 10.5 C23.1 21.8 26.3 33.1 29.4 44.5 C19.6 38 9.8 31.5 0 25 C-9.8 31.5 -19.6 38 -29.4 44.5 C-26.3 33.1 -23.1 21.8 -20 10.5 C-29.2 3.2 -38.4 -4.1 -47.6 -11.5 C-35.8 -12 -24.1 -12.5 -12.3 -13 C-8.2 -24 -4.1 -35 0 -46 Z',
  moon:
    'M-11.4 -48.7 C2.3 -51.9 16.6 -49.2 28.1 -41.3 C39.7 -33.5 47.4 -21.1 49.5 -7.3 C51.5 6.5 47.7 20.5 38.9 31.4 C30.1 42.3 17.2 49 3.2 49.9 C-10.7 50.8 -24.4 45.8 -34.5 36.2 C-25.5 38.9 -15.8 38.6 -7 35.3 C1.9 32.1 9.5 26.1 14.7 18.3 C19.9 10.4 22.4 1.1 21.9 -8.3 C21.4 -17.7 17.9 -26.7 12 -34 C6 -41.3 -2.2 -46.4 -11.4 -48.7 Z',
} as const

export type ShapeId = keyof typeof SHAPES

/** The order the shapes run in. */
export const SEQUENCE: readonly ShapeId[] = ['heart', 'star', 'moon']

/** Cubic segments per shape. */
export const SEGMENTS = 10

/** The command letters of a path in order ("MCCC...Z"): two shapes morph only when theirs are the same. */
export function commandsOf(d: string): string {
  return d.replace(/[^A-Za-z]/g, '')
}

/** Every number of a path, in order. */
export function numbersOf(d: string): number[] {
  return (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
}

/** A path of the shapes' structure (one move, cubics, close) from its numbers. */
export function pathOf(n: readonly number[]): string {
  const f = (v: number) => String(Math.round(v * 100) / 100)
  let d = `M${f(n[0]!)} ${f(n[1]!)}`
  for (let i = 2; i + 5 < n.length; i += 6) d += ` C${f(n[i]!)} ${f(n[i + 1]!)} ${f(n[i + 2]!)} ${f(n[i + 3]!)} ${f(n[i + 4]!)} ${f(n[i + 5]!)}`
  return `${d} Z`
}

const NUMBERS: Readonly<Record<ShapeId, readonly number[]>> = {
  heart: numbersOf(SHAPES.heart),
  star: numbersOf(SHAPES.star),
  moon: numbersOf(SHAPES.moon),
}

/** `a` moved toward `b` by `t` (0..1), number by number. */
export function lerpNumbers(a: readonly number[], b: readonly number[], t: number): number[] {
  return a.map((v, i) => v + (b[i]! - v) * t)
}

/** The share of the morph spent holding each shape before it starts turning into the next. */
const HOLD = 0.3

/**
 * The shape's path at `p` (0..1) of the morph: the sequence split into equal legs, each holding its shape for a
 * moment, then easing into the next; the last shape holds to the end.
 */
export function shapeAt(p: number): string {
  const legs = SEQUENCE.length - 1
  const at = Math.min(Math.max(p, 0), 1) * legs
  const leg = Math.min(Math.floor(at), legs - 1)
  const local = Math.min(1, Math.max(0, (at - leg - HOLD) / (1 - HOLD)))
  const eased = local * local * (3 - 2 * local)
  return pathOf(lerpNumbers(NUMBERS[SEQUENCE[leg]!], NUMBERS[SEQUENCE[leg + 1]!], eased))
}
