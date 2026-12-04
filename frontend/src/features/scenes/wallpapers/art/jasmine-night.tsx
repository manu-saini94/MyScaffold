// Jasmine night: a jasmine vine climbing round the corners, flowers and buds in small clusters, and gajra strings of
// buds hanging from the top.
import type { ReactNode } from 'react'
import { cornerGarland, sideSpray, trailVine } from './kit/compose'
import { Jasmine, JasmineBud } from './kit/flowers'
import { Leaf } from './kit/foliage'
import { Put, Stem } from './kit/paint'
import { defineWallpaper } from './define'

const F = <Jasmine />
const U = <JasmineBud />

/** A cluster: three open flowers and two buds, about the size of one bigger flower. */
const cluster: ReactNode = (
  <>
    <Put x={-8} y={10} r={-40} s={0.9}>{U}</Put>
    <Put x={9} y={9} r={40} s={0.8}>{U}</Put>
    <Put x={-7} y={-3} r={20} s={0.9}>{F}</Put>
    <Put x={8} y={-4} r={-10} s={0.8}>{F}</Put>
    <Put x={0} y={6} s={1}>{F}</Put>
  </>
)

const MOTIFS = { bloom: cluster, bud: F, leaf: <Leaf />, stem: 1.8 }

/** A gajra: buds strung close along a thread, opening into flowers at its end. */
const hang: ReactNode = (
  <>
    <Stem d="M40 -4 C38 40 42 80 40 120" w={0.9} />
    {Array.from({ length: 16 }, (_, i) => (
      <Put key={i} x={40 + (i % 2 ? 2.6 : -2.6)} y={6 + i * 7} r={i % 2 ? 150 : 210} s={0.62}>
        {U}
      </Put>
    ))}
    <Put x={40} y={128} s={1.1}>{cluster}</Put>
  </>
)

export default defineWallpaper('jasmine-night', {
  corner: cornerGarland(MOTIFS),
  trail: trailVine(MOTIFS),
  spray: sideSpray(MOTIFS),
  hang,
})
