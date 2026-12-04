import { useId, useMemo, useRef, type KeyboardEvent } from 'react'
import { ProgressiveImage } from '../../../../components/ProgressiveImage/ProgressiveImage'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import type { Moment } from '../../../../types/api'
import { formatDay } from '../../../story/format'
import { useOnVisible } from '../../../world/useOnVisible'
import type { SceneLayoutProps } from '../registry'
import { useRoving } from '../shared/hooks'
import { layoutAttrs, momentDay, photoLabel, stepIndex, useFinishedWhenEmpty, useFinishOnce } from '../shared/layoutKit'
import Timeline from '../timeline/index'
import { TIMELINE_DEFAULTS } from '../timeline/params'
import type { MapJourneyParams } from './params'
import { project, stopsOf, type MapPoint } from './project'
import styles from './MapJourney.module.scss'

const EAGER = 8
const THUMB_SIZES = '4rem'

/** The journey as gentle curves through the points, in story order (each bend alternates side). */
export function journeyPath(points: readonly MapPoint[]): string {
  if (points.length === 0) return ''
  const r = (n: number) => Math.round(n * 10) / 10
  return points
    .map((p, i) => {
      if (i === 0) return `M${r(p.x)} ${r(p.y)}`
      const a = points[i - 1]!
      const [dx, dy] = [p.x - a.x, p.y - a.y]
      const bend = (i % 2 ? 1 : -1) * 0.18
      return `Q${r((a.x + p.x) / 2 - dy * bend)} ${r((a.y + p.y) / 2 + dx * bend)} ${r(p.x)} ${r(p.y)}`
    })
    .join(' ')
}

/** What the legend calls a stop: its place, else its caption, else its number. */
const stopName = (m: Moment, n: number) => m.place ?? m.caption ?? `Stop ${n}`

/**
 * Map journey: the moments with coordinates as stops on a drawn map (paper, a graticule and a compass, all inline SVG
 * from the numbers; no tiles or map service is ever asked for anything), joined by a dashed path that draws itself in
 * story order. Each stop is a photo button; a legend names the places. Moments without coordinates wait in an
 * "Elsewhere" strip. Fewer than two stops draws the timeline instead. Reduced motion: the path is drawn at once.
 * Mobile fallback: the built-in names timeline; without one the legend moves under the map.
 */
export default function MapJourney(props: SceneLayoutProps<MapJourneyParams>) {
  const stops = useMemo(() => stopsOf(props.world.moments), [props.world.moments])
  if (stops.length < 2) return <Timeline {...props} params={TIMELINE_DEFAULTS} />
  return <Journey {...props} stops={stops} />
}

function Journey({ world, params, stops, onFinished, onOpenPhoto }: SceneLayoutProps<MapJourneyParams> & { stops: ReturnType<typeof stopsOf> }) {
  const { moments } = world
  const reduced = useReducedMotion()
  const finish = useFinishOnce(onFinished)
  const endRef = useRef<HTMLDivElement>(null)
  const map = useMemo(() => project(stops), [stops])
  const elsewhere = useMemo(() => moments.flatMap((_, i) => (stops.some((s) => s.index === i) ? [] : [i])), [moments, stops])
  const onMap = useRoving(map.points.length)
  const offMap = useRoving(elsewhere.length)
  const maskId = `journey-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const { style, data } = layoutAttrs(params)

  useFinishedWhenEmpty(moments.length === 0, finish)
  useOnVisible(endRef, finish)

  const keys = (roving: ReturnType<typeof useRoving>, size: number) => (e: KeyboardEvent<HTMLElement>) => {
    const target = stepIndex(e.key, roving.active, size)
    if (target === null) return
    e.preventDefault()
    roving.focus(target)
  }

  const path = journeyPath(map.points)
  const showLegend = params.captionPosition !== 'hidden'

  return (
    <section className={styles.root} style={style} {...data} data-reduced={reduced || undefined} aria-label="Our journey">
      <div className={styles.layout}>
        <div className={styles.map} style={{ aspectRatio: `${map.width} / ${map.height}` }}>
          <svg className={styles.art} viewBox={`0 0 ${map.width} ${map.height}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <rect className={styles.paper} width={map.width} height={map.height} rx="18" />
            {map.meridians.map((l) => (
              <line key={`m${l.deg}`} className={styles.grid} x1={l.x} x2={l.x} y1={0} y2={map.height} />
            ))}
            {map.parallels.map((l) => (
              <line key={`p${l.deg}`} className={styles.grid} y1={l.y} y2={l.y} x1={0} x2={map.width} />
            ))}
            <g className={styles.compass} transform={`translate(${map.width - 70} 70)`}>
              <circle r="34" />
              <path d="M0 -30 L7 0 L0 30 L-7 0 Z" />
              <path className={styles.compassNorth} d="M0 -30 L7 0 L-7 0 Z" />
              <text y="-40" textAnchor="middle">
                N
              </text>
            </g>
            {params.pathLine && (
              <>
                <mask id={maskId} className={styles.mask}>
                  <path className={styles.reveal} d={path} pathLength={1} />
                </mask>
                <path className={styles.path} d={path} mask={`url(#${maskId})`} />
              </>
            )}
          </svg>
          <ol className={styles.points} aria-label="Stops on the map" onKeyDown={keys(onMap, map.points.length)}>
            {map.points.map((p, k) => {
              const moment = moments[p.index]!
              const label = photoLabel(moment, p.index, moments.length)
              return (
                <li key={moment.id} className={styles.point} style={{ left: `${(p.x / map.width) * 100}%`, top: `${(p.y / map.height) * 100}%` }}>
                  <button
                    ref={onMap.register(k)}
                    type="button"
                    className={styles.stop}
                    data-active={onMap.active === k || undefined}
                    tabIndex={onMap.tabIndex(k)}
                    onFocus={() => onMap.setActive(k)}
                    onClick={() => onOpenPhoto(p.index)}
                    aria-label={`Open ${label}, stop ${k + 1} of ${map.points.length}`}
                  >
                    <ProgressiveImage media={moment.media} alt={label} priority={k < EAGER} className={styles.thumb} sizes={THUMB_SIZES} />
                    <span className={styles.badge} aria-hidden="true">
                      {k + 1}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
        {showLegend && (
          <ol className={styles.legend} aria-label="The places">
            {map.points.map((p, k) => {
              const moment = moments[p.index]!
              const day = formatDay(momentDay(moment))
              return (
                <li key={moment.id} className={styles.place} data-active={onMap.active === k || undefined}>
                  <span className={styles.placeNumber} aria-hidden="true">
                    {k + 1}
                  </span>
                  <span className={styles.placeName}>{stopName(moment, k + 1)}</span>
                  {day && <span className={styles.placeDay}>{day}</span>}
                </li>
              )
            })}
          </ol>
        )}
      </div>
      {elsewhere.length > 0 && (
        <section className={styles.elsewhere} aria-labelledby={`${maskId}-elsewhere`}>
          <h2 id={`${maskId}-elsewhere`} className={styles.elsewhereTitle}>
            Elsewhere
          </h2>
          <ul className={styles.strip} onKeyDown={keys(offMap, elsewhere.length)}>
            {elsewhere.map((i, k) => {
              const moment = moments[i]!
              const label = photoLabel(moment, i, moments.length)
              return (
                <li key={moment.id}>
                  <button
                    ref={offMap.register(k)}
                    type="button"
                    className={styles.stray}
                    tabIndex={offMap.tabIndex(k)}
                    onFocus={() => offMap.setActive(k)}
                    onClick={() => onOpenPhoto(i)}
                    aria-label={`Open ${label}`}
                  >
                    <ProgressiveImage media={moment.media} alt={label} className={styles.thumb} sizes={THUMB_SIZES} />
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      <div ref={endRef} className={styles.end} aria-hidden="true" />
    </section>
  )
}
