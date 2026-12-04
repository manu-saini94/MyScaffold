// Autumn maple: maple branches reaching in along the edges, leaves turning red, orange and gold.
import type { ReactNode } from 'react'
import { MapleLeaf } from './kit/foliage'
import { Diagonal, INK, Put, Stem } from './kit/paint'
import { defineWallpaper } from './define'

const TONES = [INK.bloom, INK.bloom2, INK.leaf, INK.heart] as const

/** A maple leaf on a short stalk at (x, y), its stalk toward the branch, in tone `k`. */
function L({ x, y, r, s, k }: { x: number; y: number; r: number; s: number; k: number }) {
  return (
    <Put x={x} y={y} r={r} s={s}>
      <MapleLeaf ink={TONES[k % TONES.length]} />
    </Put>
  )
}

/** A spray of leaves fanning from (x, y). */
function Fan({ x, y, r = 0, s = 1, k = 0 }: { x: number; y: number; r?: number; s?: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <L x={-14} y={8} r={215} s={0.75} k={k + 1} />
      <L x={14} y={10} r={145} s={0.7} k={k + 2} />
      <L x={0} y={16} r={180} s={0.9} k={k} />
    </g>
  )
}

const half: ReactNode = (
  <>
    <Stem d="M-8 18 C30 22 60 14 94 20 C130 26 170 14 248 10" w={3.6} />
    <Stem d="M94 20 C104 34 110 46 112 62" w={1.8} />
    <Stem d="M170 15 C178 24 182 32 182 42" w={1.4} />
    <Fan x={60} y={16} s={1.15} k={0} />
    <Fan x={112} y={62} s={0.85} r={10} k={1} />
    <Fan x={140} y={20} s={0.85} r={-6} k={2} />
    <Fan x={182} y={42} s={0.6} r={20} k={3} />
    <L x={226} y={12} r={160} s={0.55} k={1} />
  </>
)

const corner: ReactNode = (
  <>
    <Diagonal>{half}</Diagonal>
    <Stem d="M-6 -6 C14 14 28 28 44 44" w={4.6} />
    <Fan x={44} y={44} s={1.6} r={-45} k={0} />
  </>
)

const trail: ReactNode = (
  <>
    <Stem d="M0 7 C27 3 53 3 80 7 C107 11 133 11 160 7" w={1.5} />
    <L x={28} y={16} r={170} s={0.42} k={0} />
    <L x={80} y={18} r={190} s={0.36} k={1} />
    <L x={128} y={18} r={175} s={0.4} k={2} />
  </>
)

const spray: ReactNode = (
  <>
    <Stem d="M-6 62 C22 58 44 50 66 42 C80 38 90 36 100 32" w={2.6} />
    <Fan x={100} y={32} r={-80} s={0.9} k={0} />
    <L x={46} y={64} r={150} s={0.62} k={2} />
    <L x={70} y={30} r={20} s={0.55} k={1} />
  </>
)

const hang: ReactNode = (
  <>
    <Stem d="M40 -4 C42 30 36 66 40 100" w={1.8} />
    <L x={30} y={44} r={120} s={0.55} k={2} />
    <L x={50} y={70} r={230} s={0.6} k={1} />
    <Fan x={40} y={104} s={0.95} k={0} />
  </>
)

export default defineWallpaper('autumn-maple', { corner, trail, spray, hang })
