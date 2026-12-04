// Winter rose: deep roses touched with frost (pale rims, glints of ice) on a garland round the corners.
import type { ReactNode } from 'react'
import { cornerGarland, hangingStem, sideSpray, trailVine } from './kit/compose'
import { Rose, RoseBud } from './kit/flowers'
import { Leaf } from './kit/foliage'
import { Sparkle } from './kit/objects'
import { INK, Put } from './kit/paint'
import { defineWallpaper } from './define'

/** A rose with frost on it: a pale rim on the outer petals and two glints of ice. */
const frosted: ReactNode = (
  <>
    <Rose />
    <circle r="21" fill="none" stroke={INK.glow} strokeWidth="1.4" strokeDasharray="3 5" opacity="0.75" />
    <Put x={-13} y={-14} s={0.7}><Sparkle /></Put>
    <Put x={15} y={9} s={0.45}><Sparkle /></Put>
  </>
)

/** A leaf with a frosted edge. */
const frostLeaf: ReactNode = (
  <>
    <Leaf />
    <path d="M6 -6 C14 -12 26 -13 36 -7" fill="none" stroke={INK.glow} strokeWidth="1.2" opacity="0.8" strokeLinecap="round" />
  </>
)

const MOTIFS = { bloom: frosted, bud: <RoseBud />, leaf: frostLeaf }

const corner: ReactNode = (
  <>
    {cornerGarland(MOTIFS)}
    <Put x={150} y={46} s={0.8}><Sparkle /></Put>
    <Put x={46} y={150} s={0.6}><Sparkle /></Put>
    <Put x={120} y={110} s={0.5}><Sparkle /></Put>
  </>
)

export default defineWallpaper('winter-rose', {
  corner,
  trail: trailVine(MOTIFS),
  spray: sideSpray(MOTIFS),
  hang: hangingStem(MOTIFS),
})
