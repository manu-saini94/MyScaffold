import { useCallback, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import type { FrameInks } from './catalog'
import styles from './Wallpaper.module.scss'

/**
 * A wallpaper's border art, drawn in code (art/kit) in the --wp-* inks. Box sizes are SVG user units.
 */
export interface FramePieces {
  /** The top-left cluster in a 240 x 240 box, growing out of (0, 0); mirrored into the top-right corner. */
  corner: ReactNode
  /** The bottom-left cluster in a 240 x 240 box, rising from (0, 240); default: the corner turned upside down. */
  cornerBottom?: ReactNode
  /** One repeat of the trail along an edge, in a 160 x 40 box: the stem near y = 8 (the edge), leaves hanging in. */
  trail: ReactNode
  /** A spray reaching in from the left edge, in a 120 x 120 box, rooted at (0, 60). */
  spray: ReactNode
  /** A piece hanging from the top edge, in an 80 x 160 box, hung from (40, 0). Wide screens only. */
  hang?: ReactNode
}

// The trail pattern's scale on each band: 40 units become --wp-band (34px), the phone band (20px) or the vine (12px).
const FULL = 0.85
const SLIM_BAND = 0.5
const VINE = 0.3

// The art may reach a little past its box (a stem's end, a petal): each piece is drawn with this margin on every side,
// and its image is laid out as much larger (Wallpaper.module.scss .art: 12% each side).
const PAD = 0.12

// Where the side sprays and the top hangs sit (the middle of each edge stays clear), and their size.
const SPRAYS = [
  { at: '18%', s: 0.9 },
  { at: '50%', s: 1.1 },
  { at: '82%', s: 0.85 },
] as const
const HANGS = [
  { at: '14%', s: 1 },
  { at: '86%', s: 0.9 },
] as const

type Piece = 'corner' | 'cornerBottom' | 'spray' | 'hang' | 'top' | 'topSlim' | 'side' | 'vine'

const vars = (v: Record<string, string | number>) => v as CSSProperties

/** viewBox of a `w` x `h` box with the PAD margin round it. */
const padded = (w: number, h: number) => `${-w * PAD} ${-h * PAD} ${w * (1 + 2 * PAD)} ${h * (1 + 2 * PAD)}`

/** The trail as one pattern filling its image; `vertical` turns it to run down a side, its stem at the outer edge. */
function band(art: ReactNode, scale: number, vertical: boolean): ReactNode {
  const transform = vertical ? `rotate(-90) scale(${scale})` : `scale(${scale})`
  return (
    <>
      <defs>
        <pattern id="trail" width="160" height="40" patternUnits="userSpaceOnUse" patternTransform={transform}>
          {art}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#trail)" />
    </>
  )
}

/** The pieces to draw once each, as SVG documents of their own. */
function templates(pieces: FramePieces): Partial<Record<Piece, { viewBox?: string; art: ReactNode }>> {
  return {
    corner: { viewBox: padded(240, 240), art: pieces.corner },
    ...(pieces.cornerBottom ? { cornerBottom: { viewBox: padded(240, 240), art: pieces.cornerBottom } } : {}),
    spray: { viewBox: padded(120, 120), art: pieces.spray },
    ...(pieces.hang ? { hang: { viewBox: padded(80, 160), art: pieces.hang } } : {}),
    top: { art: band(pieces.trail, FULL, false) },
    topSlim: { art: band(pieces.trail, SLIM_BAND, false) },
    side: { art: band(pieces.trail, FULL, true) },
    vine: { art: band(pieces.trail, VINE, true) },
  }
}

const INK_NAMES: Readonly<Record<string, keyof FrameInks>> = {
  bloom: 'bloom',
  'bloom-2': 'bloom2',
  line: 'line',
  heart: 'heart',
  leaf: 'leaf',
  stem: 'stem',
  glow: 'glow',
}

/** A drawn piece as an image: its markup with the mode's inks written in (an image cannot read var()). */
export function pieceImage(markup: string, inks: FrameInks): string {
  const inked = markup.replace(/var\(--wp-([a-z0-9-]+)\)/g, (whole, name: string) => {
    const ink = INK_NAMES[name]
    return ink ? inks[ink] : whole
  })
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(inked)}`
}

/** The markup of each template SVG under `el`, keyed by its piece. */
function serialize(el: HTMLElement): Partial<Record<Piece, string>> {
  const serializer = new XMLSerializer()
  const drawn: Partial<Record<Piece, string>> = {}
  for (const svg of el.querySelectorAll<SVGSVGElement>('svg[data-piece]')) {
    const copy = svg.cloneNode(true) as SVGSVGElement
    copy.removeAttribute('data-piece')
    drawn[svg.dataset.piece as Piece] = serializer.serializeToString(copy)
  }
  return drawn
}

/**
 * Draws every piece once as hidden SVG (in the host the returned ref is put on), then keeps only its markup. Each
 * piece then shows as an image: one bitmap for the browser however many leaves it has, and the corners, sprays and
 * bands reuse the same one. Thousands of SVG nodes re-layerized with every frame of the falling layer or of an
 * animated title above were the cost this removes. The ref callback runs in the commit, before the first paint; the
 * images are null until then.
 */
function useFlattened(inks: FrameInks): [Partial<Record<Piece, string>> | null, (el: HTMLDivElement | null) => void] {
  const [markup, setMarkup] = useState<Partial<Record<Piece, string>> | null>(null)
  const host = useCallback((el: HTMLDivElement | null) => {
    if (el) setMarkup(serialize(el))
  }, [])
  const images = useMemo(
    () => (markup ? (Object.fromEntries(Object.entries(markup).map(([k, m]) => [k, pieceImage(m, inks)])) as Partial<Record<Piece, string>>) : null),
    [markup, inks],
  )
  return [images, host]
}

function Art({ src, className }: { src: string | undefined; className: string | undefined }) {
  return src ? <img src={src} alt="" draggable={false} className={className} /> : null
}

/**
 * The border frame on all four edges: a cluster in each corner (the only parts that sway), a trail along every edge,
 * sprays reaching in from the sides and pieces hanging from the top. Everything hugs the edges; the middle holds nothing. On phones (600px and
 * narrower) the sides keep only a thin vine and the bands thin out (Wallpaper.module.scss).
 */
export function Frame({ pieces, inks }: { pieces: FramePieces; inks: FrameInks }) {
  const [images, host] = useFlattened(inks)
  const bottom = pieces.cornerBottom ? 'cornerBottom' : 'corner'
  const flip = !pieces.cornerBottom

  const edge = (at: 'top' | 'bottom' | 'left' | 'right', extra: ReactNode) => {
    const vertical = at === 'left' || at === 'right'
    return (
      <div data-edge={at} className={`${styles.edge} ${styles[at]}`}>
        <div data-full="" className={styles.full}>
          <Art src={images?.[vertical ? 'side' : 'top']} className={styles.band} />
          {extra}
        </div>
        <div data-slim="" className={styles.slim}>
          <Art src={images?.[vertical ? 'vine' : 'topSlim']} className={styles.band} />
        </div>
      </div>
    )
  }
  const corner = (at: 'tl' | 'tr' | 'bl' | 'br', piece: Piece, flipped: boolean, dur: number, delay: number) => (
    <div data-corner={at} className={`${styles.corner} ${styles[at]} ${flipped ? styles.flipped : ''}`} style={vars({ '--dur': `${dur}s`, '--delay': `${delay}s` })}>
      <Art src={images?.[piece]} className={styles.art} />
    </div>
  )
  const sprays = SPRAYS.map((p, i) => (
    <span key={i} className={styles.spray} style={vars({ '--at': p.at, '--s': p.s })}>
      <Art src={images?.spray} className={styles.art} />
    </span>
  ))
  const hangs =
    pieces.hang &&
    HANGS.map((p, i) => (
      <span key={i} className={styles.hang} style={vars({ '--at': p.at, '--s': p.s })}>
        <Art src={images?.hang} className={styles.art} />
      </span>
    ))

  return (
    <div data-wallpaper-frame="" className={styles.frame}>
      {!images && (
        <div ref={host} hidden>
          {Object.entries(templates(pieces)).map(([name, t]) => (
            <svg key={name} data-piece={name} viewBox={t.viewBox} width={t.viewBox ? undefined : '100%'} height={t.viewBox ? undefined : '100%'}>
              {t.art}
            </svg>
          ))}
        </div>
      )}
      {edge('top', hangs)}
      {edge('bottom', null)}
      {edge('left', sprays)}
      {edge('right', sprays)}
      {corner('tl', 'corner', false, 11.2, -3.1)}
      {corner('tr', 'corner', false, 12.4, -7.6)}
      {corner('bl', bottom, flip, 10.4, -5.2)}
      {corner('br', bottom, flip, 11.8, -1.4)}
    </div>
  )
}
