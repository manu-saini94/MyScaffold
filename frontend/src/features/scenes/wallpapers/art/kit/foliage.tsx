/** Leaves and sea plants for the wallpaper frames, in the frame's inks (paint.tsx). */
import { INK, ROUND } from './paint'

/** The landing page's leaf: rooted at the origin, pointing along +x, 40 units long, with its midrib. */
export function Leaf({ ink = INK.leaf }: { ink?: string }) {
  return (
    <g>
      <path d="M0 0 C8 -13 26 -15 40 -6 C29 7 11 10 0 0 Z" fill={ink} stroke={INK.stem} strokeWidth="0.9" {...ROUND} />
      <path d="M3 -1 C16 -6 27 -7 37 -6" fill="none" stroke={INK.stem} strokeWidth="0.9" opacity="0.8" {...ROUND} />
    </g>
  )
}

/** A slender pointed leaf (lavender, jasmine, lily): rooted at the origin, pointing along +x, 36 units long. */
export function Blade({ ink = INK.leaf }: { ink?: string }) {
  return (
    <g>
      <path d="M0 0 C10 -6 24 -6 36 -1 C24 3 10 4 0 0 Z" fill={ink} stroke={INK.stem} strokeWidth="0.7" {...ROUND} />
      <path d="M2 0 C14 -2 24 -2 33 -1" fill="none" stroke={INK.stem} strokeWidth="0.7" opacity="0.7" {...ROUND} />
    </g>
  )
}

/** An ivy leaf: three pointed lobes on a heart-shaped base, veined; rooted at the origin, tip toward -y. */
export function IvyLeaf() {
  return (
    <g>
      <path
        d="M0 0 C-6 -3 -16 -1 -18 -9 C-12 -11 -9 -15 -9 -21 C-5 -19 -2 -23 0 -28 C2 -23 5 -19 9 -21 C9 -15 12 -11 18 -9 C16 -1 6 -3 0 0 Z"
        fill={INK.leaf}
        stroke={INK.stem}
        strokeWidth="0.9"
        {...ROUND}
      />
      <path d="M0 -1 L0 -24 M0 -6 L-13 -9 M0 -6 L13 -9 M0 -11 L-7 -18 M0 -11 L7 -18" fill="none" stroke={INK.stem} strokeWidth="0.7" opacity="0.75" {...ROUND} />
    </g>
  )
}

// One half of a maple leaf in a unit box (stem at the bottom, tip at 0,-1); the other half is its mirror.
const MAPLE: readonly (readonly [number, number])[] = [
  [-0.1, 0.5],
  [-0.42, 0.56],
  [-0.36, 0.38],
  [-0.86, 0.12],
  [-0.68, 0.02],
  [-0.84, -0.3],
  [-0.5, -0.2],
  [-0.46, -0.42],
  [-0.22, -0.26],
  [-0.18, -0.62],
  [-0.08, -0.52],
]
const R = 20
const MAPLE_PATH = [
  `M0 ${0.62 * R}`,
  ...MAPLE.map(([x, y]) => `L${x * R} ${y * R}`),
  `L0 ${-R}`,
  ...[...MAPLE].reverse().map(([x, y]) => `L${-x * R} ${y * R}`),
  'Z',
].join(' ')

/** A maple leaf, five lobes, stalk down; `ink` picks its autumn colour. */
export function MapleLeaf({ ink = INK.bloom }: { ink?: string }) {
  return (
    <g>
      <path d={MAPLE_PATH} fill={ink} stroke={INK.line} strokeWidth="0.7" strokeOpacity="0.6" {...ROUND} />
      <path d={`M0 ${R} L0 ${-0.8 * R} M0 ${0.3 * R} L${-0.74 * R} ${0.05 * R} M0 ${0.3 * R} L${0.74 * R} ${0.05 * R} M0 0 L${-0.66 * R} ${-0.26 * R} M0 0 L${0.66 * R} ${-0.26 * R}`} fill="none" stroke={INK.line} strokeWidth="0.7" opacity="0.6" {...ROUND} />
    </g>
  )
}

/** A lotus pad, face on: round with its notch, veins from the centre. */
export function LotusPad() {
  return (
    <g>
      <path d="M0 0 L21 -7 A22 22 0 1 1 21 7 Z" fill={INK.leaf} stroke={INK.stem} strokeWidth="0.9" {...ROUND} />
      <path d="M0 0 L-20 -9 M0 0 L-21 6 M0 0 L-8 20 M0 0 L-6 -21 M0 0 L10 -19 M0 0 L11 19" fill="none" stroke={INK.stem} strokeWidth="0.7" opacity="0.6" {...ROUND} />
    </g>
  )
}

/** A frond of seaweed swaying up from (0, 0), 56 units tall. */
export function Seaweed() {
  return (
    <path
      d="M0 0 C-6 -10 6 -20 0 -30 C-6 -40 4 -48 0 -56 C6 -48 -2 -40 4 -30 C10 -20 -2 -10 3 0 Z"
      fill={INK.leaf}
      stroke={INK.stem}
      strokeWidth="0.7"
      {...ROUND}
    />
  )
}

/** A branch of coral growing up from (0, 0), with round tips. */
export function Coral() {
  return (
    <g>
      <path
        d="M0 0 C0 -10 -2 -18 -8 -26 M0 -10 C4 -16 10 -20 12 -28 M-4 -18 C-10 -20 -14 -24 -16 -30 M6 -17 C6 -22 4 -26 2 -33"
        fill="none"
        stroke={INK.bloom}
        strokeWidth="3.2"
        {...ROUND}
      />
      <circle cx="-8" cy="-26" r="2.2" fill={INK.bloom2} />
      <circle cx="12" cy="-28" r="2.2" fill={INK.bloom2} />
      <circle cx="-16" cy="-30" r="2" fill={INK.bloom2} />
      <circle cx="2" cy="-33" r="2.2" fill={INK.bloom2} />
    </g>
  )
}
