/**
 * Frame pieces composed from motifs: the shapes several wallpapers share (a garland in the corner, a vine along the
 * edge, a spray from the side, a stem hanging from the top). A wallpaper picks its motifs, or draws its own piece.
 * Box sizes match Frame.tsx: corner 240 x 240 from (0, 0), trail 160 x 40 (stem near y = 8), spray 120 x 120 rooted
 * at (0, 60), hang 80 x 160 from (40, 0).
 */
import type { ReactNode } from 'react'
import { Diagonal, Put, Stem } from './paint'

export interface Motifs {
  /** The main flower. */
  bloom: ReactNode
  /** A small flower or bud, for the tips. */
  bud: ReactNode
  /** A leaf rooted at the origin, pointing along +x. */
  leaf: ReactNode
  /** Stem thickness (default 2.4). */
  stem?: number
}

/**
 * A garland in the corner: a curving stem along the top edge (mirrored down the side) with leaves, blooms and buds
 * thinning toward the tips, and a cluster of three blooms in the corner itself.
 */
export function cornerGarland({ bloom, bud, leaf, stem = 2.4 }: Motifs): ReactNode {
  return (
    <>
      <Diagonal>
        <Stem d="M-6 16 C40 6 84 30 132 18 C168 9 204 16 246 6" w={stem} />
        <Stem d="M96 26 C112 40 120 52 122 64" w={stem * 0.6} />
        <Put x={40} y={13} r={32} s={0.78}>{leaf}</Put>
        <Put x={76} y={21} r={-12} s={0.7}>{leaf}</Put>
        <Put x={112} y={24} r={42} s={0.66}>{leaf}</Put>
        <Put x={150} y={15} r={-8} s={0.6}>{leaf}</Put>
        <Put x={186} y={12} r={36} s={0.54}>{leaf}</Put>
        <Put x={222} y={9} r={12} s={0.44}>{leaf}</Put>
        <Put x={124} y={66} r={10} s={0.6}>{bud}</Put>
        <Put x={140} y={20} s={0.74}>{bloom}</Put>
        <Put x={196} y={18} r={18} s={0.62}>{bud}</Put>
        <Put x={236} y={9} r={40} s={0.46}>{bud}</Put>
      </Diagonal>
      <Put x={76} y={72} r={45} s={1.1}>{leaf}</Put>
      <Put x={56} y={92} r={84} s={0.95}>{leaf}</Put>
      <Put x={92} y={54} r={8} s={0.95}>{leaf}</Put>
      <Put x={100} y={36} r={20} s={1.12}>{bloom}</Put>
      <Put x={36} y={100} r={-14} s={1.12}>{bloom}</Put>
      <Put x={48} y={48} s={1.62}>{bloom}</Put>
      <Put x={92} y={92} r={-20} s={0.7}>{bud}</Put>
    </>
  )
}

/** One repeat of a vine along the edge: a gentle wave with leaves hanging in and a small flower. */
export function trailVine({ bud, leaf, stem = 1.6 }: Omit<Motifs, 'bloom'>): ReactNode {
  return (
    <>
      <Stem d="M0 8 C27 2 53 2 80 8 C107 14 133 14 160 8" w={stem} />
      <Put x={20} y={5} r={62} s={0.42}>{leaf}</Put>
      <Put x={50} y={4} r={118} s={0.36}>{leaf}</Put>
      <Put x={98} y={11} r={58} s={0.4}>{leaf}</Put>
      <Put x={128} y={13} r={120} s={0.34}>{leaf}</Put>
      <Put x={76} y={19} r={10} s={0.46}>{bud}</Put>
    </>
  )
}

/** A spray reaching in from the side: a stem with leaves, a bloom at its tip and a bud on a side shoot. */
export function sideSpray({ bloom, bud, leaf, stem = 2 }: Motifs): ReactNode {
  return (
    <>
      <Stem d="M-4 62 C22 58 44 50 66 40 C80 34 90 32 100 28" w={stem} />
      <Stem d="M34 54 C46 62 58 70 72 76" w={stem * 0.75} />
      <Put x={18} y={59} r={-40} s={0.56}>{leaf}</Put>
      <Put x={40} y={52} r={36} s={0.52}>{leaf}</Put>
      <Put x={60} y={43} r={-52} s={0.46}>{leaf}</Put>
      <Put x={52} y={66} r={64} s={0.44}>{leaf}</Put>
      <Put x={100} y={28} s={0.92}>{bloom}</Put>
      <Put x={74} y={78} r={60} s={0.62}>{bud}</Put>
    </>
  )
}

/** A stem hanging from the top edge with two leaves and a bloom at its end. */
export function hangingStem({ bloom, leaf, stem = 1.6 }: Omit<Motifs, 'bud'>): ReactNode {
  return (
    <>
      <Stem d="M40 -4 C37 30 43 62 40 102" w={stem} />
      <Put x={40} y={36} r={160} s={0.5}>{leaf}</Put>
      <Put x={40} y={64} r={22} s={0.5}>{leaf}</Put>
      <Put x={40} y={116} s={1.05}>{bloom}</Put>
    </>
  )
}
