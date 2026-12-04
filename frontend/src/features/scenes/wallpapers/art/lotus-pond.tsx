// Lotus pond: lotus flowers and buds standing over their pads in the bottom corners, willow fronds trailing down
// from the top corners, reeds along the edges.
import type { ReactNode } from 'react'
import { trailVine } from './kit/compose'
import { Lotus } from './kit/flowers'
import { Blade, LotusPad } from './kit/foliage'
import { INK, Put, Stem } from './kit/paint'
import { defineWallpaper } from './define'

const LOTUS = <Lotus />
const BLADE = <Blade />

/** A pad lying on the water: the round pad squashed into perspective. */
function Pad({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s} ${s * 0.42})`}>
      <LotusPad />
    </g>
  )
}

/** A closed lotus bud on its stalk. */
const bud: ReactNode = (
  <g>
    <path d="M0 0 C-7 -6 -6 -18 0 -26 C6 -18 7 -6 0 0 Z" fill={INK.bloom} stroke={INK.line} strokeWidth="0.8" />
    <path d="M0 -2 C-3 -10 -2 -18 0 -24" fill="none" stroke={INK.bloom2} strokeWidth="1.1" />
  </g>
)

/** Ripples: flat rings on the water. */
function Ripples({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s} ${s * 0.32})`} fill="none" stroke={INK.stem} strokeWidth="1.4" opacity="0.5">
      <circle r="22" />
      <circle r="34" opacity="0.6" />
    </g>
  )
}

const pond: ReactNode = (
  <>
    <Ripples x={110} y={226} s={1.6} />
    <Ripples x={30} y={200} s={0.9} />
    <Pad x={150} y={236} s={1.5} />
    <Pad x={40} y={226} s={1.9} />
    <Pad x={196} y={240} s={0.9} />
    <Stem d="M44 226 C46 196 40 170 46 146" w={2} />
    <Stem d="M96 236 C100 214 108 194 112 178" w={1.8} />
    <Stem d="M14 240 C14 214 18 196 16 182" w={1.6} />
    <Put x={46} y={146} s={1.6}>{LOTUS}</Put>
    <Put x={112} y={178} s={1.15}>{LOTUS}</Put>
    <Put x={16} y={182} r={-6} s={1}>{bud}</Put>
    <Put x={170} y={232} r={10} s={0.7}>{bud}</Put>
  </>
)

// Where each willow frond hangs from the top edge, and how far down it trails.
const FRONDS: readonly (readonly [number, number])[] = [
  [18, 170],
  [46, 120],
  [80, 150],
  [118, 96],
  [156, 70],
  [200, 44],
]

/** Willow fronds trailing down from the top edge. */
const willow: ReactNode = (
  <>
    <Stem d="M-6 6 C50 14 120 8 248 4" w={1.6} />
    {FRONDS.map(([x, len], i) => (
      <g key={i}>
        <Stem d={`M${x} 6 C${x - 6} ${len * 0.4} ${x + 6} ${len * 0.7} ${x} ${len}`} w={1} />
        {Array.from({ length: Math.floor(len / 16) }, (_, k) => (
          <Put key={k} x={x + (k % 2 ? 1 : -1)} y={14 + k * 16} r={k % 2 ? 70 : 110} s={0.4}>
            {BLADE}
          </Put>
        ))}
      </g>
    ))}
  </>
)

const spray: ReactNode = (
  <>
    <Pad x={20} y={84} s={1.2} />
    <Stem d="M-4 70 C20 66 40 56 56 38" w={1.8} />
    <Put x={56} y={38} r={40} s={1}>{bud}</Put>
    <Put x={-2} y={56} r={-30} s={1}>{BLADE}</Put>
  </>
)

export default defineWallpaper('lotus-pond', {
  corner: willow,
  cornerBottom: pond,
  trail: trailVine({ bud: <g transform="scale(0.5)">{bud}</g>, leaf: BLADE }),
  spray,
})
