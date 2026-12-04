// Golden marigold: toran garlands. Strings of marigold heads swag along the top on a red thread, strands drop down
// the corners and hang from the top with mango leaves; a heaped garland lies in the bottom corners.
import type { ReactNode } from 'react'
import { cornerGarland } from './kit/compose'
import { Marigold } from './kit/flowers'
import { Leaf } from './kit/foliage'
import { along, Put, Stem } from './kit/paint'
import { defineWallpaper } from './define'

const M = <Marigold />
const LEAF = <Leaf />

type Point = readonly [number, number]

/** A thread from `a` sagging through `c` to `b`, strung with `n` marigold heads of scale `s`. */
function Swag({ a, c, b, n, s }: { a: Point; c: Point; b: Point; n: number; s: number }) {
  return (
    <>
      <Stem d={`M${a[0]} ${a[1]} Q${c[0]} ${c[1]} ${b[0]} ${b[1]}`} w={1.2} />
      {along(a, c, b, n).map(([x, y], i) => (
        // the end heads stay unturned: on a repeating trail the two halves at a tile's edges must meet
        <Put key={i} x={x} y={y} r={i === 0 || i === n - 1 ? 0 : i * 23} s={s}>
          {M}
        </Put>
      ))}
    </>
  )
}

/** A strand of heads straight down from (x, y), `n` long, ending in a mango leaf. */
function Strand({ x, y, n, s }: { x: number; y: number; n: number; s: number }) {
  const step = 30 * s
  return (
    <>
      <Stem d={`M${x} ${y} L${x} ${y + step * n}`} w={1.2} />
      {Array.from({ length: n }, (_, i) => (
        <Put key={i} x={x} y={y + step * (i + 0.5)} r={i * 31} s={s}>
          {M}
        </Put>
      ))}
      <Put x={x} y={y + step * n} r={90} s={s * 1.4}>
        {LEAF}
      </Put>
    </>
  )
}

const corner: ReactNode = (
  <>
    <Swag a={[-8, 6]} c={[60, 96]} b={[132, 8]} n={9} s={0.62} />
    <Swag a={[132, 8]} c={[190, 60]} b={[250, 4]} n={7} s={0.5} />
    <Strand x={12} y={0} n={7} s={0.66} />
    <Strand x={132} y={8} n={2} s={0.56} />
    <Put x={60} y={8} r={70} s={0.8}>{LEAF}</Put>
    <Put x={90} y={8} r={110} s={0.7}>{LEAF}</Put>
    <Put x={196} y={6} r={80} s={0.6}>{LEAF}</Put>
  </>
)

/** A garland of heads and leaves lying along the bottom edges (drawn for the top, turned over onto the bottom). */
const cornerBottom: ReactNode = <g transform="matrix(1 0 0 -1 0 240)">{cornerGarland({ bloom: M, bud: M, leaf: LEAF, stem: 1.6 })}</g>

/** A swag of heads on its thread per repeat, a leaf at the pin. */
const trail: ReactNode = (
  <>
    <Swag a={[0, 6]} c={[80, 30]} b={[160, 6]} n={5} s={0.4} />
    <Put x={0} y={6} r={80} s={0.34}>{LEAF}</Put>
    <Put x={160} y={6} r={80} s={0.34}>{LEAF}</Put>
  </>
)

/** A short swag looping in from the side. */
const spray: ReactNode = (
  <>
    <Swag a={[-4, 22]} c={[90, 60]} b={[-4, 98]} n={7} s={0.5} />
    <Put x={-2} y={22} r={20} s={0.6}>{LEAF}</Put>
    <Put x={-2} y={98} r={-20} s={0.6}>{LEAF}</Put>
  </>
)

const hang: ReactNode = <Strand x={40} y={-4} n={6} s={0.62} />

export default defineWallpaper('golden-marigold', { corner, cornerBottom, trail, spray, hang })
