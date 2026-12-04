// Ocean bloom: a reef of coral, seaweed, shells and starfish growing up from the bottom corners; at the top, a beach
// garland of shells and starfish on a cord, and shell mobiles hanging.
import type { ReactNode } from 'react'
import { cornerGarland, trailVine } from './kit/compose'
import { Coral, Seaweed } from './kit/foliage'
import { Shell, Starfish } from './kit/objects'
import { INK, Put, Stem } from './kit/paint'
import { defineWallpaper } from './define'

/** Seaweed turned to point along +x, as the compositions expect. */
const frond: ReactNode = (
  <g transform="rotate(90) scale(0.7)">
    <Seaweed />
  </g>
)

const SHELL = <Shell />
const STAR = <Starfish />

/** A few bubbles: rings with a glint. */
function Bubbles({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={INK.stem} strokeWidth="0.9" opacity="0.7">
      <circle r="5" />
      <circle cx="8" cy="-12" r="3.4" />
      <circle cx="2" cy="-22" r="2.4" />
    </g>
  )
}

const reef: ReactNode = (
  <>
    <Put x={30} y={246} s={2.6}><Seaweed /></Put>
    <Put x={96} y={246} r={8} s={1.8}><Seaweed /></Put>
    <Put x={10} y={246} r={-6} s={2}><Seaweed /></Put>
    <Put x={62} y={246} s={2.6}><Coral /></Put>
    <Put x={128} y={246} r={14} s={1.7}><Coral /></Put>
    <Put x={22} y={150} r={-10} s={1.4}><Coral /></Put>
    <Put x={52} y={228} r={-20} s={1.2}>{SHELL}</Put>
    <Put x={104} y={232} r={20} s={1.1}>{STAR}</Put>
    <Put x={164} y={238} r={-10} s={0.9}>{SHELL}</Put>
    <Put x={200} y={240} r={30} s={0.7}>{STAR}</Put>
    <Put x={14} y={196} r={10} s={0.8}>{STAR}</Put>
    <Bubbles x={84} y={150} s={1.2} />
    <Bubbles x={150} y={200} s={0.9} />
  </>
)

const corner = cornerGarland({ bloom: STAR, bud: SHELL, leaf: frond, stem: 1.4 })

/** A wave of water along the edge with a shell resting in it. */
const trail: ReactNode = (
  <>
    {trailVine({ bud: SHELL, leaf: frond, stem: 1.2 })}
    <Stem d="M0 14 C20 10 40 18 60 14 C80 10 100 18 120 14 C140 10 150 16 160 14" w={0.9} opacity={0.6} />
  </>
)

const spray: ReactNode = (
  <>
    <Put x={-4} y={60} r={90} s={2}><Coral /></Put>
    <Put x={-4} y={40} r={70} s={1.4}><Seaweed /></Put>
    <Put x={-4} y={84} r={110} s={1.2}><Seaweed /></Put>
    <Put x={46} y={62} r={80} s={0.8}>{SHELL}</Put>
    <Bubbles x={84} y={50} s={0.9} />
  </>
)

/** A shell mobile: a cord with a starfish and two shells. */
const hang: ReactNode = (
  <>
    <Stem d="M40 -4 L40 112" w={1} />
    <Put x={40} y={40} r={180} s={0.8}>{SHELL}</Put>
    <Put x={40} y={78} r={180} s={0.9}>{SHELL}</Put>
    <Put x={40} y={122} s={1.3}>{STAR}</Put>
  </>
)

export default defineWallpaper('ocean-bloom', { corner, cornerBottom: reef, trail, spray, hang })
