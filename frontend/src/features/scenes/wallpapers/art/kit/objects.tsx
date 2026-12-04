/** Things that are not plants, for the wallpaper frames: lanterns, shells, ribbons, seals, letters and sparkles. */
import { INK, ROUND, Ring } from './paint'

/** A round paper lantern hung from (0, -24), glowing, with gold caps and a tassel. */
export function Lantern() {
  return (
    <g>
      <circle r="30" fill={INK.glow} opacity="0.22" />
      <circle r="21" fill={INK.glow} opacity="0.25" />
      <rect x="-7" y="-24" width="14" height="5" rx="1.2" fill={INK.heart} stroke={INK.line} strokeWidth="0.6" />
      <ellipse rx="16" ry="19" fill={INK.bloom} />
      <ellipse cx="-6" cy="-2" rx="5" ry="13" fill={INK.bloom2} opacity="0.6" />
      <g fill="none" stroke={INK.line} strokeWidth="0.9" opacity="0.6">
        <ellipse rx="9" ry="19" />
        <path d="M0 -19 L0 19" />
        <ellipse rx="16" ry="19" />
      </g>
      <rect x="-7" y="18" width="14" height="5" rx="1.2" fill={INK.heart} stroke={INK.line} strokeWidth="0.6" />
      <path d="M0 23 L0 37 M-2.5 25 L-3 35 M2.5 25 L3 35" fill="none" stroke={INK.leaf} strokeWidth="1.3" {...ROUND} />
    </g>
  )
}

/** A scallop shell, hinge down. */
export function Shell() {
  return (
    <g>
      <path
        d="M0 12 C-4 10 -15 2 -15 -4 C-15 -10 -8 -14 0 -14 C8 -14 15 -10 15 -4 C15 2 4 10 0 12 Z"
        fill={INK.bloom2}
        stroke={INK.line}
        strokeWidth="0.8"
        {...ROUND}
      />
      <g fill="none" stroke={INK.line} strokeWidth="0.6" opacity="0.7" {...ROUND}>
        {[-3, -2, -1, 0, 1, 2, 3].map((k) => (
          <path key={k} d={`M0 10 L${k * 4.3} ${-13 + Math.abs(k) * 1.4}`} />
        ))}
      </g>
      <path d="M-4.5 11 L4.5 11 L3.5 15 L-3.5 15 Z" fill={INK.bloom2} stroke={INK.line} strokeWidth="0.7" {...ROUND} />
    </g>
  )
}

/** A starfish with five soft arms and a few dots. */
export function Starfish() {
  const arm = 'M0 0 C-3 -4 -3 -10 0 -16 C3 -10 3 -4 0 0 Z'
  return (
    <g>
      <Ring n={5}>
        <path d={arm} fill={INK.bloom} stroke={INK.line} strokeWidth="0.7" {...ROUND} />
        <circle cy="-8" r="0.9" fill={INK.heart} />
        <circle cy="-12" r="0.7" fill={INK.heart} />
      </Ring>
      <circle r="3.4" fill={INK.bloom} />
    </g>
  )
}

/** A ribbon bow: two loops, a knot and two tails. */
export function Bow() {
  const edge = { stroke: INK.line, strokeWidth: 0.8, ...ROUND } as const
  return (
    <g>
      <path d="M-1 1 C-4 8 -8 16 -12 24 L-7 22 L-5 28 C-2 18 0 9 1 1 Z" fill={INK.bloom} {...edge} />
      <path d="M1 1 C4 8 9 15 14 22 L9 21 L8 27 C4 18 1 9 -1 1 Z" fill={INK.bloom} {...edge} />
      <path d="M0 0 C-6 -10 -22 -14 -22 -4 C-22 6 -8 4 0 0 Z" fill={INK.bloom} {...edge} />
      <path d="M0 0 C6 -10 22 -14 22 -4 C22 6 8 4 0 0 Z" fill={INK.bloom} {...edge} />
      <path d="M-3 -2 C-8 -7 -16 -8 -17 -4 M3 -2 C8 -7 16 -8 17 -4" fill="none" stroke={INK.bloom2} strokeWidth="1.4" {...ROUND} />
      <ellipse rx="3.6" ry="4.2" fill={INK.bloom2} {...edge} />
    </g>
  )
}

/** A wax seal: a scalloped disc pressed with a heart. */
export function WaxSeal() {
  return (
    <g>
      <Ring n={14}>
        <circle cy="-9" r="2.8" fill={INK.heart} />
      </Ring>
      <circle r="9.4" fill={INK.heart} />
      <circle r="6.2" fill="none" stroke={INK.bloom2} strokeWidth="0.8" opacity="0.7" />
      <path d="M0 3 C-5 -1 -4 -5 -1.6 -4.4 C-0.8 -4.2 0 -3.4 0 -2.6 C0 -3.4 0.8 -4.2 1.6 -4.4 C4 -5 5 -1 0 3 Z" fill={INK.bloom2} opacity="0.8" />
    </g>
  )
}

/** A folded letter, sealed. */
export function Envelope() {
  return (
    <g>
      <rect x="-22" y="-15" width="44" height="30" rx="1.5" fill={INK.leaf} stroke={INK.line} strokeWidth="0.9" />
      <path d="M-22 -15 L0 3 L22 -15 M-22 15 L-6 1 M22 15 L6 1" fill="none" stroke={INK.line} strokeWidth="0.8" opacity="0.8" {...ROUND} />
      <g transform="translate(0 2) scale(0.55)">
        <WaxSeal />
      </g>
    </g>
  )
}

/** A small heart, point down. */
export function Heart({ ink = INK.bloom2 }: { ink?: string }) {
  return <path d="M0 7 C-9 0 -8 -7 -3.4 -7 C-1.6 -7 0 -5.6 0 -4 C0 -5.6 1.6 -7 3.4 -7 C8 -7 9 0 0 7 Z" fill={ink} />
}

/** A four-pointed sparkle (a star, frost, a glint). */
export function Sparkle({ ink = INK.glow }: { ink?: string }) {
  return <path d="M0 -8 L1.6 -1.6 L8 0 L1.6 1.6 L0 8 L-1.6 1.6 L-8 0 L-1.6 -1.6 Z" fill={ink} />
}
