/**
 * How the admin pickers present the 25 layouts: grouped by kind, each with a readable label and a one-line hint.
 * Pure data; catalog.test.ts checks that every layout kind sits in exactly one group.
 */
import type { LayoutKind } from './schema'

interface LayoutInfo {
  label: string
  hint: string
}

const INFO: Record<LayoutKind, LayoutInfo> = {
  masonry: { label: 'Masonry', hint: 'Photos at their own shape in tidy columns' },
  'gallery-wall': { label: 'Gallery wall', hint: 'Framed photos hung on a wall' },
  bento: { label: 'Bento', hint: 'A tiled grid with one big favourite' },
  'heart-mosaic': { label: 'Heart mosaic', hint: 'Small photos arranged in a heart' },
  calendar: { label: 'Calendar', hint: 'Month pages with each photo on its day' },
  'film-strip': { label: 'Film strip', hint: 'Film that winds sideways as you scroll down' },
  'filmstrip-reel': { label: 'Filmstrip reel', hint: 'A reel you swipe through frame by frame' },
  'ken-burns': { label: 'Ken Burns', hint: 'A slow zooming slideshow, one photo at a time' },
  letterbox: { label: 'Letterbox', hint: 'A cinema-wide slideshow between black bars' },
  coverflow: { label: 'Coverflow', hint: 'Photos turning past like album covers' },
  'card-stack': { label: 'Card stack', hint: 'A deck of photos you swipe through' },
  'netflix-rows': { label: 'Netflix rows', hint: 'Sideways rows, one per month' },
  timeline: { label: 'Timeline', hint: 'Photos along a line, month by month' },
  'split-story': { label: 'Split story', hint: 'A photo beside its words, one by one' },
  magazine: { label: 'Magazine', hint: 'Spreads like a printed magazine' },
  'parallax-scroll': { label: 'Parallax scroll', hint: 'Photos drifting at depth as you scroll' },
  envelopes: { label: 'Envelopes', hint: 'Sealed envelopes that open on a photo' },
  postcards: { label: 'Postcards', hint: 'Postcards with stamps and a note' },
  'polaroid-scatter': { label: 'Polaroid scatter', hint: 'Polaroids scattered across a table' },
  scrapbook: { label: 'Scrapbook', hint: 'Taped prints and doodles on a page' },
  'photo-booth': { label: 'Photo booth', hint: 'Tilted strips of four, like a booth print' },
  clothesline: { label: 'Clothesline', hint: 'Photos pegged on gently swaying strings' },
  'map-journey': { label: 'Map journey', hint: 'Your trip drawn on a map, stop by stop' },
  orbit: { label: 'Orbit', hint: 'Photos circling the favourite in the middle' },
  constellation: { label: 'Constellation', hint: 'Photos as stars joined in the night sky' },
}

export interface LayoutGroup {
  label: string
  kinds: readonly LayoutKind[]
}

export const LAYOUT_GROUPS: readonly LayoutGroup[] = [
  { label: 'Grids & walls', kinds: ['masonry', 'gallery-wall', 'bento', 'heart-mosaic', 'calendar'] },
  {
    label: 'Film & slideshow',
    kinds: ['film-strip', 'filmstrip-reel', 'ken-burns', 'letterbox', 'coverflow', 'card-stack', 'netflix-rows'],
  },
  { label: 'Story', kinds: ['timeline', 'split-story', 'magazine', 'parallax-scroll', 'envelopes', 'postcards'] },
  { label: 'Playful', kinds: ['polaroid-scatter', 'scrapbook', 'photo-booth', 'clothesline'] },
  { label: 'Maps & orbits', kinds: ['map-journey', 'orbit', 'constellation'] },
]

export const layoutLabel = (kind: LayoutKind): string => INFO[kind].label

export const layoutHint = (kind: LayoutKind): string => INFO[kind].hint
