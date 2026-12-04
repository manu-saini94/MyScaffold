// Moonlit lilies: white lilies and long buds on a garland round the corners, glints of moonlight among them, and
// lilies hanging from the top.
import type { ReactNode } from 'react'
import { cornerGarland, hangingStem, sideSpray, trailVine } from './kit/compose'
import { Lily } from './kit/flowers'
import { Blade } from './kit/foliage'
import { Sparkle } from './kit/objects'
import { INK, Put } from './kit/paint'
import { defineWallpaper } from './define'

/** A lily with a soft moonlit halo. */
const bloom: ReactNode = (
  <>
    <circle r="24" fill={INK.glow} opacity="0.22" />
    <Lily />
  </>
)

/** A long closed lily bud. */
const bud: ReactNode = (
  <g transform="rotate(30)">
    <path d="M0 6 C-4 0 -4 -12 0 -22 C4 -12 4 0 0 6 Z" fill={INK.bloom2} stroke={INK.line} strokeWidth="0.8" />
    <path d="M0 4 C-1 -4 -1 -12 0 -18" fill="none" stroke={INK.line} strokeWidth="0.6" opacity="0.6" />
  </g>
)

const MOTIFS = { bloom, bud, leaf: <Blade /> }
const GLINT = <Sparkle />

const corner: ReactNode = (
  <>
    {cornerGarland(MOTIFS)}
    <Put x={156} y={58} s={0.7}>{GLINT}</Put>
    <Put x={58} y={156} s={0.6}>{GLINT}</Put>
    <Put x={128} y={128} s={0.45}>{GLINT}</Put>
  </>
)

export default defineWallpaper('moonlit-lilies', {
  corner,
  trail: trailVine(MOTIFS),
  spray: sideSpray(MOTIFS),
  hang: hangingStem(MOTIFS),
})
