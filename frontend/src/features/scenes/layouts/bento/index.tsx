import { useMemo, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import type { Moment } from '../../../../types/api'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { useElementWidth, useRoving } from '../shared/hooks'
import { entrance, layoutAttrs, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import type { BentoParams } from './params'
import styles from './Bento.module.scss'

export type Tile = 'hero' | 'tall' | 'wide' | 'small'

const EAGER = 5
/** The rhythm after the hero: mostly small tiles, a tall and a wide one now and then. */
const FEATURE_RHYTHM: readonly Tile[] = ['small', 'tall', 'small', 'small', 'wide', 'small']
const MOSAIC_RHYTHM: readonly Tile[] = ['tall', 'small', 'wide', 'small', 'small', 'tall', 'small', 'wide']

/** The hero of feature-first: the first favourite, else the first photo. */
export function heroIndex(moments: readonly Moment[]): number {
  return Math.max(0, moments.findIndex((m) => m.favourite))
}

/** The tile size each photo asks for, in story order (placeTiles may shrink one so the grid has no holes). */
export function bentoTiles(moments: readonly Moment[], pattern: BentoParams['pattern']): Tile[] {
  if (pattern === 'mosaic') return moments.map((_, i) => MOSAIC_RHYTHM[i % MOSAIC_RHYTHM.length]!)
  const hero = heroIndex(moments)
  let k = 0
  return moments.map((_, i) => (i === hero ? 'hero' : FEATURE_RHYTHM[k++ % FEATURE_RHYTHM.length]!))
}

export interface Cell {
  col: number
  row: number
  w: number
  h: number
}

const SPAN: Readonly<Record<Tile, readonly [number, number]>> = { hero: [2, 2], tall: [1, 2], wide: [2, 1], small: [1, 1] }

/**
 * Explicit grid cells for the tiles, in story order and in reading order alike: each tile starts at the first free
 * cell after the one before it, so the eye, the Tab order and the screen reader all meet the photos in the same
 * order (no dense packing). A tile that does not fit where it falls is shrunk (narrower, then shorter, then small),
 * so no hole is left behind it.
 */
export function placeTiles(tiles: readonly Tile[], columns: number): Cell[] {
  const cols = Math.max(1, Math.floor(columns))
  const taken = new Set<number>()
  const free = (col: number, row: number, w: number, h: number) => {
    if (col + w > cols) return false
    for (let r = row; r < row + h; r++) for (let c = col; c < col + w; c++) if (taken.has(r * cols + c)) return false
    return true
  }
  let cursor = 0
  return tiles.map((tile) => {
    while (taken.has(cursor)) cursor++
    const row = Math.floor(cursor / cols)
    const col = cursor % cols
    const [w0, h0] = SPAN[tile]
    const w = Math.min(w0, cols)
    const [cw, ch] = ([[w, h0], [1, h0], [w, 1], [1, 1]] as const).find(([cw2, ch2]) => free(col, row, cw2, ch2))!
    for (let r = row; r < row + ch; r++) for (let c = col; c < col + cw; c++) taken.add(r * cols + c)
    cursor++
    return { col, row, w: cw, h: ch }
  })
}

/**
 * Bento: an editorial grid of mixed tiles, the hero photo (feature-first) twice the size of the rest. Two columns on
 * a phone. Tab reaches the active tile, the arrows step through in story order, Enter opens. Mobile fallback: the
 * built-in names masonry; without one it is a two-column grid.
 */
export default function Bento({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<BentoParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const rootRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const roving = useRoving(count)
  const width = useElementWidth(rootRef)
  const cols = width < 820 ? 2 : params.columns
  const tiles = useMemo(() => bentoTiles(moments, params.pattern), [moments, params.pattern])
  const cells = useMemo(() => placeTiles(tiles, cols), [tiles, cols])
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useOnVisible(endRef, finish)

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const target = stepIndex(e.key, roving.active, count)
    if (target === null) return
    e.preventDefault()
    roving.focus(target)
  }

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>The tiles are still being set.</p>
      </div>
    )
  }

  return (
    <div ref={rootRef} className={styles.root} style={{ ...style, '--bento-cols': cols } as CSSProperties} {...data} data-reduced={reduced || undefined}>
      <ul className={styles.grid} aria-label="Photos" onKeyDown={onKeyDown}>
        {moments.map((moment, i) => {
          const label = photoLabel(moment, i, count)
          const cell = cells[i]!
          const place = { gridColumn: `${cell.col + 1} / span ${cell.w}`, gridRow: `${cell.row + 1} / span ${cell.h}` }
          return (
            <m.li key={moment.id} className={styles.tile} style={place} data-tile={tiles[i]} {...entrance(params.entranceAnimation, reduced, i)}>
              <button
                ref={roving.register(i)}
                type="button"
                className={styles.card}
                tabIndex={roving.tabIndex(i)}
                onFocus={() => roving.setActive(i)}
                onClick={() => onOpenPhoto(i)}
                aria-label={`Open ${label}`}
              >
                <span className={styles.photo}>
                  <ProgressiveImage media={moment.media} alt={label} priority={i < EAGER} className={styles.img} sizes={cell.w > 1 ? '(min-width: 820px) 50vw, 100vw' : '(min-width: 820px) 25vw, 50vw'} />
                </span>
                {moment.caption && params.captionPosition !== 'hidden' && (
                  <span className={styles.caption} aria-hidden="true">
                    {moment.caption}
                  </span>
                )}
              </button>
            </m.li>
          )
        })}
      </ul>
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}
