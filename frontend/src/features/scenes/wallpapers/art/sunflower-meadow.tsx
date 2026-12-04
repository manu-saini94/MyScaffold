// Sunflower meadow: tall sunflowers rising from the bottom corners on leafy stems, a garland of heads round the top
// corners, and grass with small buds along the edges.
import type { ReactNode } from 'react'
import { cornerGarland, sideSpray, trailVine } from './kit/compose'
import { Sunflower } from './kit/flowers'
import { Blade, Leaf } from './kit/foliage'
import { Put, Stem } from './kit/paint'
import { defineWallpaper } from './define'

const SUN = <Sunflower />
const LEAF = <Leaf />

/** A small closed sunflower bud: a green head with a gold fringe. */
const bud: ReactNode = (
  <g transform="scale(0.5)">
    <Sunflower />
  </g>
)

const MOTIFS = { bloom: SUN, bud, leaf: LEAF }

const tall: ReactNode = (
  <>
    <Stem d="M16 246 C14 204 22 172 26 128" w={3} />
    <Stem d="M58 246 C62 208 76 170 96 138" w={3} />
    <Stem d="M100 246 C112 226 130 210 150 196" w={2.4} />
    <Put x={22} y={208} r={-150} s={1.1}>{LEAF}</Put>
    <Put x={30} y={170} r={-30} s={0.95}>{LEAF}</Put>
    <Put x={70} y={200} r={-36} s={1.05}>{LEAF}</Put>
    <Put x={80} y={170} r={-160} s={0.8}>{LEAF}</Put>
    <Put x={124} y={222} r={-30} s={0.8}>{LEAF}</Put>
    <Put x={150} y={196} r={20} s={0.85}>{SUN}</Put>
    <Put x={26} y={112} r={-8} s={1.25}>{SUN}</Put>
    <Put x={98} y={124} r={14} s={1.45}>{SUN}</Put>
    <Put x={6} y={246} r={-70} s={1.4}><Blade /></Put>
    <Put x={40} y={246} r={-110} s={1.2}><Blade /></Put>
    <Put x={86} y={246} r={-80} s={1.1}><Blade /></Put>
    <Put x={180} y={246} r={-120} s={0.9}><Blade /></Put>
  </>
)

export default defineWallpaper('sunflower-meadow', {
  corner: cornerGarland(MOTIFS),
  cornerBottom: tall,
  trail: trailVine(MOTIFS),
  spray: sideSpray(MOTIFS),
})
