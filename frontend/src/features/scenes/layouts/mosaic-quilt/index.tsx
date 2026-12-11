import { useMemo, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import type { Moment } from '../../../../types/api'
import { useOnVisible } from '../../../world/useOnVisible'
import { placeTiles, type Tile } from '../bento/index'
import type { SceneLayoutProps } from '../registry'
import { aspectOf, uncroppedAttrs } from '../shared/fit'
import { useElementWidth, useRoving } from '../shared/hooks'
import { entrance, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import type { MosaicQuiltParams } from './params'
import styles from './MosaicQuilt.module.scss'

const EAGER = 6

/** The patch each photo asks for: a favourite is large, a landscape wide, a portrait tall. */
export function quiltTiles(moments: readonly Moment[]): Tile[] {
  return moments.map(({ favourite, media }) => {
    if (favourite) return 'hero'
    const aspect = aspectOf(media)
    return aspect >= 1.2 ? 'wide' : aspect <= 0.85 ? 'tall' : 'small'
  })
}

/**
 * Mosaic quilt: cloth patches sewn in a grid (bento's placement: story order, no holes), each sized by its photo's
 * shape. The photo lies whole on its patch; the cloth fills the rest. Tab reaches the active patch, the arrows step
 * through in order. Mobile fallback: none (two columns on a phone).
 */
export default function MosaicQuilt({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<MosaicQuiltParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const rootRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const roving = useRoving(count)
  const width = useElementWidth(rootRef)
  const cols = width < 820 ? 2 : params.columns
  const tiles = useMemo(() => quiltTiles(moments), [moments])
  const cells = useMemo(() => placeTiles(tiles, cols), [tiles, cols])
  const { style, data } = uncroppedAttrs(params)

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
        <p>The first patch of this quilt is still to be sewn.</p>
      </div>
    )
  }

  return (
    <div ref={rootRef} className={styles.root} style={{ ...style, '--quilt-cols': cols } as CSSProperties} {...data} data-reduced={reduced || undefined}>
      <ul className={styles.grid} aria-label="Photos" onKeyDown={onKeyDown}>
        {moments.map((moment, i) => {
          const label = photoLabel(moment, i, count)
          const cell = cells[i]!
          const place = { gridColumn: `${cell.col + 1} / span ${cell.w}`, gridRow: `${cell.row + 1} / span ${cell.h}` }
          return (
            <m.li key={moment.id} className={styles.patch} style={place} {...entrance(params.entranceAnimation, reduced, i)}>
              <button
                ref={roving.register(i)}
                type="button"
                className={styles.card}
                data-stitched={params.stitches || undefined}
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
