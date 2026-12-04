// Starry vines: dark ivy trailing round the edges, starry little flowers and glints of starlight caught in it.
import type { ReactNode } from 'react'
import { cornerGarland, hangingStem, sideSpray, trailVine } from './kit/compose'
import { IvyLeaf } from './kit/foliage'
import { Sparkle } from './kit/objects'
import { INK, Put, Ring } from './kit/paint'
import { defineWallpaper } from './define'

/** An ivy leaf turned to point along +x, as the compositions expect. */
const ivy: ReactNode = (
  <g transform="rotate(90) translate(0 2)">
    <IvyLeaf />
  </g>
)

/** A star flower: five pointed gold petals and a bright glint at its heart. */
const starFlower: ReactNode = (
  <>
    <circle r="16" fill={INK.glow} opacity="0.18" />
    <Ring n={5}>
      <path d="M0 0 C-3.5 -5 -2.5 -11 0 -15 C2.5 -11 3.5 -5 0 0 Z" fill={INK.bloom} stroke={INK.line} strokeWidth="0.6" />
    </Ring>
    <Sparkle ink={INK.heart} />
  </>
)

const glint: ReactNode = <Sparkle ink={INK.bloom2} />

const MOTIFS = { bloom: starFlower, bud: glint, leaf: ivy, stem: 2 }

const corner: ReactNode = (
  <>
    {cornerGarland(MOTIFS)}
    <Put x={150} y={60} s={0.7}>{glint}</Put>
    <Put x={60} y={150} s={0.55}>{glint}</Put>
    <Put x={124} y={124} s={0.45}>{glint}</Put>
  </>
)

export default defineWallpaper('starry-vines', {
  corner,
  trail: trailVine(MOTIFS),
  spray: sideSpray(MOTIFS),
  hang: hangingStem(MOTIFS),
})
