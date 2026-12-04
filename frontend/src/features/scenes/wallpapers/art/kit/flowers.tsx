/**
 * Flowers for the wallpaper frames, drawn in code. Each is centred on the origin, about 40 units across, in the
 * frame's inks (paint.tsx). Line work after the landing page's rose (components/Rose).
 */
import { INK, ROUND, Ring, Stem } from './paint'

const OUTLINE = { fill: 'none', stroke: INK.line, ...ROUND } as const

// A rose petal from the centre outward: a rounded fan with a slightly rolled lip.
const ROSE_PETAL = 'M0 0 C-11 -3 -15 -14 -9 -20 C-5 -23.5 5 -23.5 9 -20 C15 -14 11 -3 0 0 Z'

/**
 * A full rose seen from above: two rings of rounded petals, the outer paler, around a tight spiralled heart, with the
 * landing page's fine line work on the petal edges.
 */
export function Rose() {
  return (
    <g>
      <Ring n={5} from={8}>
        <path d={ROSE_PETAL} fill={INK.bloom2} stroke={INK.line} strokeWidth="0.8" strokeOpacity="0.7" {...ROUND} />
        <path d="M-7 -19 C-3 -21 3 -21 7 -19" fill="none" stroke={INK.line} strokeWidth="0.8" opacity="0.55" {...ROUND} />
      </Ring>
      <Ring n={5} from={44}>
        <path d={ROSE_PETAL} transform="scale(0.72)" fill={INK.bloom} stroke={INK.line} strokeWidth="0.9" strokeOpacity="0.75" {...ROUND} />
      </Ring>
      <circle r="8" fill={INK.bloom} />
      <g {...OUTLINE} strokeWidth="1.1">
        <path d="M0 -6.5 C5 -6.5 7.5 -1.5 5 3 C2.5 7 -3.5 6.5 -5.5 2.5 C-7.5 -1.5 -4.5 -7.5 1.5 -7.5" />
        <path d="M-1.5 -3 C1.5 -4 4 -1.5 2.5 1.5 C1 3.5 -2 3 -2.5 1" />
      </g>
      <path d="M-12 -12 C-9 -15 -5 -16 -2 -15.5" fill="none" stroke={INK.glow} strokeWidth="1.1" opacity="0.5" {...ROUND} />
    </g>
  )
}

/** A closed rose bud in its green calyx. */
export function RoseBud() {
  return (
    <g>
      <path d="M0 -13 C7 -9 9 2 0 9 C-9 2 -7 -9 0 -13 Z" fill={INK.bloom} />
      <path d="M0 -13 C-3 -6 -2 2 3 6" {...OUTLINE} strokeWidth="1.2" />
      <path d="M0 10 C-5 8 -9 3 -10 -5 C-6 -1 -3 2 0 4 C3 2 6 -1 10 -5 C9 3 5 8 0 10 Z" fill={INK.leaf} stroke={INK.stem} strokeWidth="0.8" {...ROUND} />
    </g>
  )
}

/** A full peony: a ring of soft outer petals, a ring of deeper ones, a ruffled heart. */
export function Peony() {
  return (
    <g>
      <Ring n={9}>
        <ellipse cx="0" cy="-13" rx="11" ry="9.5" fill={INK.bloom2} stroke={INK.line} strokeWidth="0.7" strokeOpacity="0.6" />
      </Ring>
      <Ring n={7} from={22}>
        <ellipse cx="0" cy="-8" rx="9" ry="8" fill={INK.bloom} stroke={INK.line} strokeWidth="0.7" strokeOpacity="0.7" />
      </Ring>
      <circle r="7.5" fill={INK.bloom} />
      <path d="M-5 -1 C-3 -6 3 -6 5 -1 M-4 3 C-2 0 2 0 4 3 M-6 -4 C-5 -8 -1 -9 1 -8" {...OUTLINE} strokeWidth="0.9" />
      <circle cx="2" cy="-3" r="1.3" fill={INK.heart} />
    </g>
  )
}

const BLOSSOM_PETAL = 'M0 0 C-8 -4 -10 -15 -4 -19 L0 -16 L4 -19 C10 -15 8 -4 0 0 Z'

/** A cherry blossom: five notched petals and a spray of stamens. */
export function Blossom() {
  return (
    <g>
      <Ring n={5}>
        <path d={BLOSSOM_PETAL} fill={INK.bloom} stroke={INK.line} strokeWidth="0.6" strokeOpacity="0.55" {...ROUND} />
        <path d="M0 -2 C-1 -7 -1 -11 0 -14" fill="none" stroke={INK.bloom2} strokeWidth="1.2" opacity="0.9" {...ROUND} />
      </Ring>
      <circle r="3.4" fill={INK.bloom2} />
      <Ring n={7} from={12}>
        <path d="M0 0 L0 -7.5" stroke={INK.heart} strokeWidth="0.7" {...ROUND} />
        <circle cy="-7.8" r="0.95" fill={INK.heart} />
      </Ring>
    </g>
  )
}

/** A cherry bud on its short stalk. */
export function BlossomBud() {
  return (
    <g>
      <Stem d="M0 10 C0 6 0 4 0 2" w={1} />
      <path d="M0 -6 C4 -6 6 -1 4 3 C2 5 -2 5 -4 3 C-6 -1 -4 -6 0 -6 Z" fill={INK.bloom} stroke={INK.line} strokeWidth="0.5" strokeOpacity="0.6" />
      <path d="M-4 3 C-3 6 3 6 4 3 C2 4 -2 4 -4 3 Z" fill={INK.leaf} />
    </g>
  )
}

/** A lavender sprig standing up from (0, 0): florets crowding the top of a slim stem, two narrow leaves at its foot. */
export function Lavender() {
  const florets = Array.from({ length: 12 }, (_, k) => {
    const y = -24 - k * 3.1
    const side = k % 2 === 0 ? -1 : 1
    const r = 2.6 - k * 0.09
    return (
      <ellipse key={k} cx={side * 2.3} cy={y} rx={r} ry={r * 1.25} fill={k % 3 === 1 ? INK.bloom2 : INK.bloom} transform={`rotate(${side * 18} ${side * 2.3} ${y})`} />
    )
  })
  return (
    <g>
      <Stem d="M0 0 C1 -20 -1 -40 0 -62" w={1.3} />
      <path d="M0 -4 C-6 -10 -10 -16 -12 -26 C-7 -18 -3 -12 0 -8 Z" fill={INK.leaf} />
      <path d="M0 -6 C6 -12 9 -18 10 -28 C6 -20 3 -14 0 -10 Z" fill={INK.leaf} />
      {florets}
      <ellipse cx="0" cy="-62" rx="1.6" ry="2.4" fill={INK.bloom2} />
    </g>
  )
}

/** A marigold head: rings of ruffled petals, orange outside, gold within. */
export function Marigold() {
  return (
    <g>
      <Ring n={16}>
        <circle cy="-12" r="4.8" fill={INK.bloom} stroke={INK.line} strokeWidth="0.6" strokeOpacity="0.7" />
      </Ring>
      <Ring n={11} from={16}>
        <circle cy="-7.5" r="4.2" fill={INK.bloom2} stroke={INK.line} strokeWidth="0.5" strokeOpacity="0.6" />
      </Ring>
      <circle r="5" fill={INK.bloom} />
      <circle r="2.2" fill={INK.heart} />
    </g>
  )
}

const JASMINE_PETAL = 'M0 0 C-3.2 -4 -3.4 -9 0 -12.5 C3.4 -9 3.2 -4 0 0 Z'

/** A jasmine flower: five pointed white petals around a small golden eye. */
export function Jasmine() {
  return (
    <g>
      <Ring n={5} from={10}>
        <path d={JASMINE_PETAL} fill={INK.bloom} stroke={INK.line} strokeWidth="0.7" {...ROUND} />
      </Ring>
      <circle r="1.7" fill={INK.heart} />
    </g>
  )
}

/** A slender jasmine bud. */
export function JasmineBud() {
  return <path d="M0 0 C-2.2 -4 -2.2 -9 0 -13 C2.2 -9 2.2 -4 0 0 Z" fill={INK.bloom2} stroke={INK.line} strokeWidth="0.6" {...ROUND} />
}

/** A sunflower: twenty pointed petals in two golds around a dark seeded heart. */
export function Sunflower() {
  return (
    <g>
      <Ring n={20}>
        <path d="M0 -9 C-3.2 -13 -2.6 -19 0 -23.5 C2.6 -19 3.2 -13 0 -9 Z" fill={INK.bloom} stroke={INK.line} strokeWidth="0.5" strokeOpacity="0.7" />
      </Ring>
      <Ring n={20} from={9}>
        <path d="M0 -9 C-2.6 -12 -2 -16 0 -19.5 C2 -16 2.6 -12 0 -9 Z" fill={INK.bloom2} />
      </Ring>
      <circle r="10.5" fill={INK.heart} />
      <Ring n={12}>
        <circle cy="-7.2" r="0.9" fill={INK.bloom2} opacity="0.5" />
        <circle cy="-4" r="0.8" fill={INK.bloom2} opacity="0.4" transform="rotate(15)" />
      </Ring>
    </g>
  )
}

/** A lotus in bloom, seen from the side, standing on (0, 0). */
export function Lotus() {
  const petal = { stroke: INK.line, strokeWidth: 0.8, ...ROUND } as const
  return (
    <g>
      <path d="M0 0 C-14 -4 -23 -14 -21 -27 C-12 -21 -4 -12 0 0 Z" fill={INK.bloom2} {...petal} />
      <path d="M0 0 C14 -4 23 -14 21 -27 C12 -21 4 -12 0 0 Z" fill={INK.bloom2} {...petal} />
      <path d="M0 0 C-10 -8 -13 -22 -7 -33 C-2 -23 0 -11 0 0 Z" fill={INK.bloom} {...petal} />
      <path d="M0 0 C10 -8 13 -22 7 -33 C2 -23 0 -11 0 0 Z" fill={INK.bloom} {...petal} />
      <path d="M0 0 C-7 -10 -6 -27 0 -37 C6 -27 7 -10 0 0 Z" fill={INK.bloom} {...petal} />
      <path d="M0 -4 C-1 -14 -1 -24 0 -32" fill="none" stroke={INK.bloom2} strokeWidth="1.2" {...ROUND} />
      <ellipse cx="0" cy="-1" rx="6" ry="2" fill={INK.heart} opacity="0.8" />
    </g>
  )
}

/** A lily, face on: six pointed petals with a pale midline, and long stamens. */
export function Lily() {
  return (
    <g>
      <Ring n={6}>
        <path d="M0 0 C-5.5 -5 -5.5 -14 0 -21.5 C5.5 -14 5.5 -5 0 0 Z" fill={INK.bloom} stroke={INK.line} strokeWidth="0.8" {...ROUND} />
        <path d="M0 -3 C-0.5 -8 -0.5 -13 0 -17" fill="none" stroke={INK.bloom2} strokeWidth="1.3" {...ROUND} />
      </Ring>
      <Ring n={6} from={30}>
        <path d="M0 -1 C1 -5 1 -8 0 -11" fill="none" stroke={INK.heart} strokeWidth="0.7" {...ROUND} />
        <ellipse cy="-11.6" rx="1.7" ry="0.85" fill={INK.heart} />
      </Ring>
      <circle r="1.6" fill={INK.heart} />
    </g>
  )
}
