import { useMemo, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { m } from 'motion/react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import type { Moment } from '../../../../types/api'
import { formatDay } from '../../../story/format'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { chunk } from '../shared/groups'
import { useRoving } from '../shared/hooks'
import { entrance, layoutAttrs, momentDay, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import type { MagazineParams } from './params'
import styles from './Magazine.module.scss'

const EAGER = 2
/** The most columns the rest of a spread gets below the wide breakpoint. */
const NARROW_COLUMNS = 3

/** The lead paragraph of a spread: the moment's note, else when and where it was; null when nothing is known. */
export function leadText(moment: Moment, locale?: string): string | null {
  if (moment.note?.trim()) return moment.note.trim()
  const day = formatDay(momentDay(moment), locale)
  if (day && moment.place) return `On ${day}, at ${moment.place}.`
  if (day) return `On ${day}.`
  return moment.place ? `At ${moment.place}.` : null
}

/**
 * Magazine: the chapter as spreads of `perSpread` photos. Each opens with a big lead photo, its caption as a
 * pull-quote in the heading face and a lead paragraph with a drop cap; the rest sit in `columns` columns under it.
 * Spreads alternate sides on a wide screen and stack into one column on a phone (its mobile fallback is that column).
 * Tab reaches the active photo, the arrows step through in story order, Enter opens.
 */
export default function Magazine({ world, params, onFinished, onOpenPhoto }: SceneLayoutProps<MagazineParams>) {
  const { moments } = world
  const count = moments.length
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const endRef = useRef<HTMLDivElement>(null)
  const roving = useRoving(count)
  const spreads = useMemo(() => chunk(count, params.perSpread), [count, params.perSpread])
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(count === 0, finish)
  useOnVisible(endRef, finish)

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = stepIndex(e.key, roving.active, count)
    if (target === null) return
    e.preventDefault()
    roving.focus(target)
  }

  if (count === 0) {
    return (
      <div className={styles.empty}>
        <p>This issue is still at the printer.</p>
      </div>
    )
  }

  const photo = (i: number, lead: boolean) => {
    const moment = moments[i]!
    const label = photoLabel(moment, i, count)
    return (
      <button
        ref={roving.register(i)}
        type="button"
        className={styles.card}
        tabIndex={roving.tabIndex(i)}
        onFocus={() => roving.setActive(i)}
        onClick={() => onOpenPhoto(i)}
        aria-label={`Open ${label}`}
      >
        <ProgressiveImage
          media={moment.media}
          alt={label}
          priority={i < EAGER}
          sizes={lead ? '(min-width: 820px) 40rem, 100vw' : `(min-width: 820px) ${Math.round(70 / params.columns)}vw, 100vw`}
        />
      </button>
    )
  }

  return (
    <div
      className={styles.root}
      style={{ ...style, '--layout-columns': params.columns, '--layout-columns-narrow': Math.min(params.columns, NARROW_COLUMNS) } as CSSProperties}
      {...data}
      data-drop-cap={params.dropCap || undefined}
      data-reduced={reduced || undefined}
      onKeyDown={onKeyDown}
    >
      {spreads.map((spread, s) => {
        const [leadIndex, ...rest] = spread.indices
        const lead = moments[leadIndex!]!
        const text = leadText(lead)
        return (
          <m.article key={spread.key} className={styles.spread} data-flip={s % 2 === 1 || undefined} {...entrance(params.entranceAnimation, reduced)}>
            <figure className={styles.leadFigure}>{photo(leadIndex!, true)}</figure>
            <div className={styles.copy}>
              {lead.caption && params.captionPosition !== 'hidden' && (
                // the lead photo's label already reads the caption: the quote is its printed echo
                <blockquote className={styles.pull} aria-hidden="true">
                  {lead.caption}
                </blockquote>
              )}
              {text && <p className={styles.lead}>{text}</p>}
            </div>
            {rest.length > 0 && (
              <div className={styles.rest}>
                {rest.map((i) => (
                  <figure key={moments[i]!.id} className={styles.restFigure}>
                    {photo(i, false)}
                    {moments[i]!.caption && params.captionPosition !== 'hidden' && (
                      <figcaption className={styles.caption} aria-hidden="true">
                        {moments[i]!.caption}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            )}
          </m.article>
        )
      })}
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </div>
  )
}
