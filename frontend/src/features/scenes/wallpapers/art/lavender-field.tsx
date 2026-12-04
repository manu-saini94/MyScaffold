// Lavender field: sprigs fanning out of every corner (hanging bunches at the top, growing up at the bottom), little
// sprigs along the edges, and tied bunches hanging from the top.
import type { ReactNode } from 'react'
import { Lavender } from './kit/flowers'
import { Blade } from './kit/foliage'
import { Bow } from './kit/objects'
import { Put, Stem } from './kit/paint'
import { defineWallpaper } from './define'

const SPRIG = <Lavender />
const BLADE = <Blade />

/** A sprig rooted at (x, y) pointing at `deg` degrees (0 = right, 90 = down), `s` long (1 = 62 units). */
function Sprig({ x, y, deg, s }: { x: number; y: number; deg: number; s: number }) {
  return (
    <Put x={x} y={y} r={deg + 90} s={s}>
      {SPRIG}
    </Put>
  )
}

const FAN: readonly [number, number][] = [
  [8, 2.9],
  [20, 2.4],
  [31, 3.2],
  [42, 2.2],
  [52, 3],
  [63, 2.3],
  [74, 2.8],
  [84, 2.1],
]

const corner: ReactNode = (
  <>
    <Put x={2} y={2} r={14} s={2.2}>{BLADE}</Put>
    <Put x={2} y={2} r={58} s={2}>{BLADE}</Put>
    <Put x={2} y={2} r={80} s={2.3}>{BLADE}</Put>
    {FAN.map(([deg, s], i) => (
      <Sprig key={i} x={0} y={0} deg={deg} s={s} />
    ))}
    <Put x={30} y={30} r={-45} s={1.3}><Bow /></Put>
  </>
)

const trail: ReactNode = (
  <>
    <Stem d="M0 5 C40 3 120 7 160 5" w={1} />
    <Sprig x={18} y={4} deg={70} s={0.42} />
    <Sprig x={58} y={5} deg={110} s={0.36} />
    <Sprig x={98} y={5} deg={78} s={0.44} />
    <Sprig x={138} y={5} deg={104} s={0.34} />
    <Put x={40} y={5} r={60} s={0.4}>{BLADE}</Put>
    <Put x={120} y={6} r={120} s={0.36}>{BLADE}</Put>
  </>
)

const spray: ReactNode = (
  <>
    <Put x={0} y={60} r={-18} s={1.1}>{BLADE}</Put>
    <Put x={0} y={60} r={24} s={1}>{BLADE}</Put>
    <Sprig x={-4} y={60} deg={-22} s={1.45} />
    <Sprig x={-4} y={60} deg={0} s={1.75} />
    <Sprig x={-4} y={60} deg={20} s={1.4} />
  </>
)

/** A bunch hung upside down to dry, tied with a bow. */
const hang: ReactNode = (
  <>
    <Stem d="M40 -4 L40 14" w={1} />
    <Sprig x={40} y={14} deg={78} s={2} />
    <Sprig x={40} y={14} deg={90} s={2.2} />
    <Sprig x={40} y={14} deg={102} s={1.9} />
    <Put x={40} y={16} s={0.6}><Bow /></Put>
  </>
)

export default defineWallpaper('lavender-field', { corner, trail, spray, hang })
