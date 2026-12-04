// Lantern festival: paper lanterns hanging on strings from a cord along the top, plum blossom between them; at the
// bottom, a blossoming branch with small lanterns hung from its twigs.
import type { ReactNode } from 'react'
import { Blossom, BlossomBud } from './kit/flowers'
import { Lantern } from './kit/objects'
import { Put, Stem } from './kit/paint'
import { defineWallpaper } from './define'

const LANTERN = <Lantern />
const B = <Blossom />
const U = <BlossomBud />

/** A lantern hung from (x, 0) on a string `len` long, at scale `s`; the lantern's ring is 24 units above its middle. */
function Hung({ x, top = 0, len, s }: { x: number; top?: number; len: number; s: number }) {
  return (
    <>
      <Stem d={`M${x} ${top} L${x} ${top + len}`} w={1.1} />
      <Put x={x} y={top + len + 24 * s} s={s}>
        {LANTERN}
      </Put>
    </>
  )
}

const corner: ReactNode = (
  <>
    <Stem d="M-6 8 C30 22 70 24 110 14 C150 4 190 12 246 6" w={1.6} />
    <Stem d="M8 -6 C14 40 10 90 16 150" w={1.4} />
    <Hung x={26} top={0} len={128} s={0.78} />
    <Hung x={66} top={20} len={36} s={1.15} />
    <Hung x={118} top={13} len={22} s={0.82} />
    <Hung x={174} top={8} len={12} s={0.6} />
    <Hung x={222} top={7} len={6} s={0.45} />
    <Put x={96} y={18} r={20} s={0.5}>{B}</Put>
    <Put x={144} y={8} r={-10} s={0.42}>{B}</Put>
    <Put x={200} y={9} r={30} s={0.36}>{U}</Put>
    <Put x={14} y={64} r={-20} s={0.46}>{B}</Put>
    <Put x={12} y={208} r={10} s={0.4}>{U}</Put>
  </>
)

/** A blossoming branch rising from the bottom-left, small lanterns hanging from its twigs. */
const cornerBottom: ReactNode = (
  <>
    <Stem d="M-6 236 C30 222 60 200 84 168 C102 144 128 128 160 118" w={4} />
    <Stem d="M84 168 C110 166 140 172 172 184" w={2.4} />
    <Stem d="M40 214 C40 190 34 170 24 150" w={2.2} />
    <Stem d="M128 128 C132 112 138 100 146 92" w={1.6} />
    <Stem d="M150 176 L150 196" w={1} />
    <Stem d="M118 128 L118 150" w={1} />
    <Put x={150} y={210} s={0.55}>{LANTERN}</Put>
    <Put x={118} y={164} s={0.5}>{LANTERN}</Put>
    <Put x={24} y={150} r={-10} s={0.75}>{B}</Put>
    <Put x={84} y={168} r={20} s={0.9}>{B}</Put>
    <Put x={160} y={118} r={10} s={0.7}>{B}</Put>
    <Put x={146} y={92} r={30} s={0.5}>{U}</Put>
    <Put x={174} y={184} r={40} s={0.55}>{B}</Put>
    <Put x={56} y={198} r={-30} s={0.6}>{B}</Put>
    <Put x={100} y={142} r={60} s={0.5}>{U}</Put>
  </>
)

/** A cord swagging between pins, a blossom on each pin (drawn on both tile ends, so the halves meet) and a tassel. */
const trail: ReactNode = (
  <>
    <Stem d="M0 7 C40 20 120 20 160 7" w={1.3} />
    <Put x={0} y={7} s={0.3}>{B}</Put>
    <Put x={160} y={7} s={0.3}>{B}</Put>
    <Stem d="M80 17 L80 30" w={1} ink="var(--wp-leaf)" />
    <circle cx="80" cy="32" r="2.2" fill="var(--wp-heart)" />
  </>
)

/** A plum sprig from the side with a small lantern hanging from its tip. */
const spray: ReactNode = (
  <>
    <Stem d="M-6 62 C22 58 46 48 70 40 C82 36 92 34 100 32" w={2.6} />
    <Stem d="M86 35 L86 54" w={1} />
    <Put x={86} y={54 + 24 * 0.62} s={0.62}>{LANTERN}</Put>
    <Put x={40} y={52} r={-20} s={0.62}>{B}</Put>
    <Put x={70} y={40} r={30} s={0.5}>{B}</Put>
    <Put x={102} y={31} r={10} s={0.42}>{U}</Put>
  </>
)

/** A long string with a big lantern and a small one below it. */
const hang: ReactNode = (
  <>
    <Stem d="M40 -4 L40 30" w={1.1} />
    <Put x={40} y={30 + 24 * 1.15} s={1.15}>{LANTERN}</Put>
    <Stem d="M40 96 L40 112" w={1} />
    <Put x={40} y={112 + 24 * 0.6} s={0.6}>{LANTERN}</Put>
  </>
)

export default defineWallpaper('lantern-festival', { corner, cornerBottom, trail, spray, hang })
