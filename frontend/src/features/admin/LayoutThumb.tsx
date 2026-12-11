import type { ReactNode } from 'react'
import type { LayoutKind } from '../scenes/layouts/schema'
import styles from './ChapterEditor.module.scss'

/** x, y, width, height, rotation in degrees. */
type Box = readonly [number, number, number, number, number?]

interface Drawing {
  boxes: readonly Box[]
  /** A guide line behind the boxes (a string, a route, a ring). */
  line?: string
}

const DRAWINGS: Record<LayoutKind, Drawing> = {
  masonry: { boxes: [[3, 3, 12, 18], [3, 23, 12, 10], [18, 3, 12, 10], [18, 15, 12, 18], [33, 3, 12, 15], [33, 20, 12, 13]] },
  'gallery-wall': { boxes: [[4, 5, 15, 19], [22, 4, 11, 9], [36, 7, 8, 12], [22, 17, 11, 15], [7, 27, 9, 6], [36, 23, 9, 8]] },
  bento: { boxes: [[3, 3, 25, 20], [30, 3, 15, 9], [30, 14, 15, 9], [3, 25, 12, 8], [17, 25, 11, 8], [30, 25, 15, 8]] },
  'heart-mosaic': { boxes: [[9, 6, 7, 7], [17, 8, 7, 7], [25, 8, 7, 7], [33, 6, 7, 7], [9, 14, 7, 7], [17, 16, 7, 7], [25, 16, 7, 7], [33, 14, 7, 7], [17, 24, 7, 7], [25, 24, 7, 7]] },
  calendar: { boxes: [[4, 4, 40, 5], [4, 12, 7, 6], [15, 12, 7, 6], [26, 12, 7, 6], [37, 12, 7, 6], [4, 20, 7, 6], [15, 20, 7, 6], [26, 20, 7, 6], [37, 20, 7, 6], [4, 28, 7, 5], [15, 28, 7, 5]] },
  'film-strip': { boxes: [[1, 12, 13, 13], [17, 12, 13, 13], [33, 12, 13, 13]], line: 'M0 8H48M0 29H48' },
  'filmstrip-reel': { boxes: [[2, 11, 7, 15], [12, 7, 24, 23], [39, 11, 7, 15]] },
  'ken-burns': { boxes: [[3, 3, 42, 27], [18, 32, 3, 2], [23, 32, 3, 2], [28, 32, 3, 2]] },
  letterbox: { boxes: [[0, 2, 48, 5], [4, 10, 40, 16], [0, 29, 48, 5]] },
  coverflow: { boxes: [[3, 12, 7, 13], [11, 10, 7, 17], [15, 6, 18, 24], [30, 10, 7, 17], [38, 12, 7, 13]] },
  'card-stack': { boxes: [[13, 6, 20, 24, -10], [15, 6, 20, 24, 8], [14, 6, 20, 24]] },
  'netflix-rows': { boxes: [[3, 4, 12, 8], [17, 4, 12, 8], [31, 4, 12, 8], [3, 15, 12, 8], [17, 15, 12, 8], [31, 15, 12, 8], [3, 26, 12, 8], [17, 26, 12, 8], [31, 26, 12, 8]] },
  timeline: { boxes: [[8, 3, 13, 9], [27, 13, 13, 9], [8, 23, 13, 9]], line: 'M24 1V35M21 7H24M24 17H27M21 27H24' },
  'split-story': { boxes: [[3, 4, 20, 13], [27, 7, 18, 2], [27, 12, 13, 2], [25, 20, 20, 13], [3, 23, 18, 2], [3, 28, 13, 2]] },
  magazine: { boxes: [[3, 3, 20, 30], [26, 3, 19, 14], [26, 20, 19, 2], [26, 25, 19, 2], [26, 30, 12, 2]] },
  'parallax-scroll': { boxes: [[4, 5, 14, 18], [21, 14, 11, 14], [34, 3, 11, 14], [31, 22, 9, 11]] },
  envelopes: { boxes: [[3, 8, 20, 14], [25, 18, 20, 14]], line: 'M3 8L13 16L23 8M25 18L35 26L45 18' },
  postcards: { boxes: [[3, 5, 24, 16, -6], [20, 16, 24, 16, 5], [38, 19, 3, 4, 5]] },
  'polaroid-scatter': { boxes: [[4, 4, 13, 16, -14], [19, 14, 13, 16, 7], [31, 3, 13, 16, 12]] },
  scrapbook: { boxes: [[4, 5, 18, 14, -5], [25, 4, 18, 11, 4], [10, 22, 13, 11, 6], [27, 18, 16, 15, -7], [10, 3, 7, 3, -20]] },
  'photo-booth': { boxes: [[9, 3, 12, 7, -7], [10, 11, 12, 7, -7], [11, 19, 12, 7, -7], [12, 27, 12, 7, -7], [29, 3, 12, 7, 6], [28, 11, 12, 7, 6], [27, 19, 12, 7, 6], [26, 27, 12, 7, 6]] },
  clothesline: { boxes: [[5, 9, 10, 13, -5], [19, 12, 10, 13], [33, 9, 10, 13, 5]], line: 'M0 6Q24 17 48 6' },
  'map-journey': { boxes: [[3, 22, 9, 8], [19, 6, 9, 8], [35, 19, 9, 8]], line: 'M7 26Q10 8 23 10T39 23' },
  orbit: { boxes: [[18, 12, 12, 12], [21, 1, 6, 6], [39, 15, 6, 6], [21, 29, 6, 6], [3, 15, 6, 6]], line: 'M24 4A18 14 0 1 1 23.9 4' },
  constellation: { boxes: [[4, 23, 5, 5], [13, 8, 5, 5], [25, 18, 5, 5], [33, 4, 5, 5], [40, 27, 5, 5]], line: 'M6 25L15 10L27 20L35 6L42 29' },
  'hero-spotlight': { boxes: [[6, 2, 36, 23], [6, 28, 6, 6], [13.5, 28, 6, 6], [21, 28, 6, 6], [28.5, 28, 6, 6], [36, 28, 6, 6]] },
  'justified-rows': { boxes: [[2, 3, 18, 13], [22, 3, 9, 13], [33, 3, 13, 13], [2, 19, 11, 13], [15, 19, 31, 13]] },
  'mosaic-quilt': { boxes: [[3, 3, 20, 14], [25, 3, 9, 14], [36, 3, 9, 6], [36, 11, 9, 6], [3, 19, 9, 14], [14, 19, 9, 14], [25, 19, 20, 14]], line: 'M24 1V35M1 18H47' },
  'flower-bloom': { boxes: [[19, 13, 10, 10], [20, 2, 8, 8], [31, 7, 8, 8, 60], [31, 21, 8, 8, 120], [20, 26, 8, 8], [9, 21, 8, 8, 60], [9, 7, 8, 8, 120]] },
  'wave-ribbon': { boxes: [[5, 2, 15, 9], [28, 13, 15, 9], [5, 25, 15, 9]], line: 'M12 6C12 18 36 10 36 18S12 22 12 30' },
  'diary-pages': { boxes: [[12, 4, 20, 13, -2], [12, 20, 20, 2], [12, 25, 24, 2], [12, 30, 16, 2]], line: 'M5 1H43V35H5ZM9 1V35' },
}

function Frame({ children }: { children?: ReactNode }) {
  return (
    <svg className={styles.layoutThumb} viewBox="0 0 48 36" aria-hidden="true" focusable="false">
      {children}
    </svg>
  )
}

/** A drawn plan of how a layout arranges photos. No kind (or one not known here) draws an empty frame. */
export function LayoutThumb({ kind }: { kind?: LayoutKind }) {
  const drawing = kind ? DRAWINGS[kind] : undefined
  if (!drawing) return <Frame />
  return (
    <Frame>
      {drawing.line && <path d={drawing.line} fill="none" stroke="currentColor" strokeWidth="1" opacity="0.5" />}
      {drawing.boxes.map(([x, y, width, height, turn], i) => (
        <rect
          key={i}
          x={x}
          y={y}
          width={width}
          height={height}
          rx="1"
          fill="currentColor"
          opacity="0.75"
          transform={turn ? `rotate(${turn} ${x + width / 2} ${y + height / 2})` : undefined}
        />
      ))}
    </Frame>
  )
}
