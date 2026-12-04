// Sakura spring: dark cherry branches reaching in along the edges, clustered with blossom and buds.
import type { ReactNode } from 'react'
import { Blossom, BlossomBud } from './kit/flowers'
import { Leaf } from './kit/foliage'
import { Diagonal, Put, Stem } from './kit/paint'
import { defineWallpaper } from './define'

const B = <Blossom />
const U = <BlossomBud />
const L = <Leaf />

/** A tight cluster of blossom around (x, y): `n` flowers (1..4) and a bud, turned by `r`. */
function Cluster({ x, y, s = 1, r = 0, n = 3 }: { x: number; y: number; s?: number; r?: number; n?: number }) {
  const spots: [number, number, number, number][] = [
    [0, 0, 0, 1],
    [14, 8, 30, 0.8],
    [-10, 12, -24, 0.74],
    [8, -12, 60, 0.66],
  ]
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <Put x={-16} y={-4} r={-30} s={0.7}>{U}</Put>
      {spots.slice(0, n).map(([dx, dy, rot, k], i) => (
        <Put key={i} x={dx} y={dy} r={rot} s={k}>
          {B}
        </Put>
      ))}
    </g>
  )
}

/** The branch along the top edge (mirrored down the side): bark that thins and twigs off, blossom on the joints. */
const half: ReactNode = (
  <>
    <Stem d="M-8 22 C20 24 40 18 64 22 C92 27 118 18 146 20 C176 22 206 14 248 12" w={4.2} />
    <Stem d="M64 22 C78 34 88 44 92 60" w={2.4} />
    <Stem d="M146 20 C160 32 166 40 168 50" w={1.8} />
    <Stem d="M118 20 C126 12 134 8 140 4" w={1.6} />
    <Stem d="M206 15 C214 22 220 28 222 36" w={1.3} />
    <Put x={96} y={30} r={50} s={0.5}>{L}</Put>
    <Put x={178} y={22} r={30} s={0.42}>{L}</Put>
    <Cluster x={66} y={22} s={1.05} n={4} />
    <Cluster x={92} y={62} s={0.8} r={40} n={3} />
    <Cluster x={146} y={20} s={0.9} r={-20} n={3} />
    <Cluster x={168} y={52} s={0.6} r={60} n={2} />
    <Cluster x={208} y={14} s={0.7} r={10} n={2} />
    <Put x={140} y={4} r={30} s={0.6}>{U}</Put>
    <Put x={222} y={38} r={10} s={0.55}>{U}</Put>
    <Put x={244} y={12} r={60} s={0.5}>{U}</Put>
  </>
)

const corner: ReactNode = (
  <>
    <Diagonal>{half}</Diagonal>
    <Stem d="M-6 -6 C14 14 26 26 40 40" w={5.2} />
    <Cluster x={34} y={34} s={1.35} n={4} r={15} />
  </>
)

const trail: ReactNode = (
  <>
    <Stem d="M0 9 C30 6 50 10 80 8 C110 6 130 11 160 9" w={1.8} />
    <Stem d="M40 8 C46 14 50 20 52 26" w={1} />
    <Stem d="M120 8 C116 14 114 18 113 24" w={1} />
    <Put x={52} y={28} s={0.38}>{B}</Put>
    <Put x={113} y={26} r={30} s={0.3}>{U}</Put>
  </>
)

const spray: ReactNode = (
  <>
    <Stem d="M-6 64 C20 60 40 54 60 46 C76 40 88 38 104 30" w={3} />
    <Stem d="M40 54 C52 62 60 70 66 82" w={1.6} />
    <Put x={30} y={58} r={40} s={0.42}>{L}</Put>
    <Cluster x={62} y={46} s={0.85} n={3} r={-10} />
    <Cluster x={104} y={30} s={0.7} n={2} r={20} />
    <Cluster x={66} y={84} s={0.6} n={2} r={60} />
  </>
)

/** A weeping twig hanging from the top, blossom all down it. */
const hang: ReactNode = (
  <>
    <Stem d="M40 -4 C44 30 34 70 40 120" w={1.8} />
    <Put x={42} y={30} r={10} s={0.5}>{B}</Put>
    <Put x={36} y={58} r={-20} s={0.62}>{B}</Put>
    <Put x={39} y={88} r={30} s={0.7}>{B}</Put>
    <Cluster x={40} y={122} s={0.85} n={3} r={10} />
  </>
)

export default defineWallpaper('sakura-spring', { corner, trail, spray, hang })
