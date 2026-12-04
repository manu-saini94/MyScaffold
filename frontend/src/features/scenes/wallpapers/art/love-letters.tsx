// Love letters: satin ribbons running along the edges from a tied bow in each corner, sealed letters tucked in the
// corners, wax seals and small hearts; ribbon streamers hang from the top with a seal on each.
import type { ReactNode } from 'react'
import { Bow, Envelope, Heart, WaxSeal } from './kit/objects'
import { Diagonal, INK, Put, ROUND } from './kit/paint'
import { defineWallpaper } from './define'

const BOW = <Bow />
const SEAL = <WaxSeal />
const HEART = <Heart />

/** A satin ribbon along `d`: a broad band with a lighter sheen along its middle. */
function Ribbon({ d, w = 6 }: { d: string; w?: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={INK.line} strokeWidth={w + 1.4} opacity="0.5" {...ROUND} />
      <path d={d} fill="none" stroke={INK.bloom} strokeWidth={w} {...ROUND} />
      <path d={d} fill="none" stroke={INK.bloom2} strokeWidth={w * 0.3} opacity="0.85" {...ROUND} />
    </>
  )
}

const half: ReactNode = (
  <>
    <Ribbon d="M40 30 C80 10 120 34 160 18 C190 8 214 16 248 10" />
    <Put x={128} y={30} r={-14} s={0.8}>{HEART}</Put>
    <Put x={196} y={22} r={10} s={0.6}>{HEART}</Put>
    <Put x={160} y={18} s={0.85}>{SEAL}</Put>
  </>
)

const corner: ReactNode = (
  <>
    <Diagonal>{half}</Diagonal>
    <Put x={78} y={70} r={-16} s={1.9}><Envelope /></Put>
    <Put x={36} y={36} r={-45} s={1.6}>{BOW}</Put>
    <Put x={120} y={98} r={20} s={0.9}>{HEART}</Put>
    <Put x={96} y={130} r={-10} s={0.6}>{HEART}</Put>
  </>
)

/** A ribbon wave along the edge, a little heart in each dip. */
const trail: ReactNode = (
  <>
    <Ribbon d="M0 8 C27 2 53 2 80 8 C107 14 133 14 160 8" w={3.6} />
    <Put x={40} y={18} r={-10} s={0.5}>{HEART}</Put>
    <Put x={120} y={24} r={12} s={0.42}>{HEART}</Put>
  </>
)

/** A letter tucked in from the side, a bow on its corner. */
const spray: ReactNode = (
  <>
    <Ribbon d="M-6 62 C20 70 40 50 60 58" w={4} />
    <Put x={52} y={58} r={14} s={1.3}><Envelope /></Put>
    <Put x={24} y={60} r={-20} s={0.9}>{BOW}</Put>
    <Put x={92} y={34} r={14} s={0.7}>{HEART}</Put>
  </>
)

/** Ribbon streamers falling from a bow, a wax seal on the longer one. */
const hang: ReactNode = (
  <>
    <Ribbon d="M36 14 C30 44 44 74 34 112" w={4.2} />
    <Ribbon d="M44 14 C52 40 40 62 48 86" w={4.2} />
    <Put x={40} y={12} s={1}>{BOW}</Put>
    <Put x={34} y={120} s={1}>{SEAL}</Put>
    <Put x={50} y={96} r={10} s={0.55}>{HEART}</Put>
  </>
)

export default defineWallpaper('love-letters', { corner, trail, spray, hang })
