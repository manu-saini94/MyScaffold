/**
 * Pure geometry of the map journey: the moments' coordinates projected equirectangularly (longitude scaled by the
 * cosine of the mean latitude) into a box with padding, and a graticule at a round step. No tiles, no map service:
 * everything is drawn from these numbers.
 */
import type { Moment } from '../../../../types/api'

export interface Stop {
  /** Index of the moment in the chapter. */
  index: number
  lat: number
  lng: number
}

export interface MapPoint {
  index: number
  /** In viewBox units. */
  x: number
  y: number
}

export interface Projection {
  width: number
  height: number
  points: MapPoint[]
  /** Graticule lines at round degrees: x for meridians, y for parallels (viewBox units). */
  meridians: { deg: number; x: number }[]
  parallels: { deg: number; y: number }[]
}

const valid = (lat: unknown, lng: unknown): boolean =>
  typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) &&
  Math.abs(lat) <= 90 && Math.abs(lng) <= 180

/** The moments that carry coordinates, in story order. */
export function stopsOf(moments: readonly Moment[]): Stop[] {
  return moments.flatMap((m, index) => (valid(m.lat, m.lng) ? [{ index, lat: m.lat!, lng: m.lng! }] : []))
}

const STEPS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 30]
/** A round graticule step that draws about four lines across `span` degrees. */
export function graticuleStep(span: number): number {
  return STEPS.find((s) => span / s <= 5) ?? 30
}

const PAD = 0.14
const MIN_SPAN = 0.02
const MIN_ASPECT = 0.55
const MAX_ASPECT = 1.1

/**
 * The stops' longitudes, unwrapped so the map spans the shortest arc that holds them all: the circle is cut at its
 * widest empty gap, and the longitudes after the cut move up by 360. Fiji (178°E) to Samoa (171°W) becomes a short
 * hop east; London, New York and Tokyo, whose widest gap is over the Pacific, stay as they are.
 */
export function unwrapLongitudes(lngs: readonly number[]): number[] {
  if (lngs.length < 2) return [...lngs]
  const sorted = [...lngs].sort((a, b) => a - b)
  // the gap after each sorted longitude, the last one wrapping round to the first
  let widest = sorted.length - 1
  let widestGap = sorted[0]! + 360 - sorted[widest]!
  for (let i = 0; i < sorted.length - 1; i++) {
    const gap = sorted[i + 1]! - sorted[i]!
    if (gap > widestGap) [widest, widestGap] = [i, gap]
  }
  if (widest === sorted.length - 1) return [...lngs] // the widest gap already is the wrap: nothing to move
  const start = sorted[widest + 1]!
  return lngs.map((lng) => (lng < start ? Math.round((lng + 360) * 1e6) / 1e6 : lng))
}

/** Where the stops sit in a `width`-wide box: their bounding box fitted inside the padding, centred. */
export function project(stops: readonly Stop[], width = 1000): Projection {
  const lngs = unwrapLongitudes(stops.map((s) => s.lng))
  const lat0 = stops.reduce((sum, s) => sum + s.lat, 0) / Math.max(1, stops.length)
  const k = Math.max(0.2, Math.cos((lat0 * Math.PI) / 180))
  const xs = lngs.map((lng) => lng * k)
  const ys = stops.map((s) => -s.lat)
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)]
  const [minY, maxY] = [Math.min(...ys), Math.max(...ys)]
  const spanX = Math.max(maxX - minX, MIN_SPAN)
  const spanY = Math.max(maxY - minY, MIN_SPAN)
  const height = Math.round(width * Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, spanY / spanX)))
  const scale = Math.min((width * (1 - 2 * PAD)) / spanX, (height * (1 - 2 * PAD)) / spanY)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const toX = (px: number) => width / 2 + (px - cx) * scale
  const toY = (py: number) => height / 2 + (py - cy) * scale
  const round = (n: number) => Math.round(n * 10) / 10

  // the degrees the box shows, for the graticule
  const lngAt = (x: number) => (cx + (x - width / 2) / scale) / k
  const latAt = (y: number) => -(cy + (y - height / 2) / scale)
  const [lngW, lngE] = [lngAt(0), lngAt(width)]
  const [latN, latS] = [latAt(0), latAt(height)]
  const step = graticuleStep(Math.max(lngE - lngW, latN - latS))
  const lines = (from: number, to: number) => {
    const out: number[] = []
    for (let d = Math.ceil(from / step) * step; d <= to && out.length < 24; d += step) out.push(Math.round(d / step) * step)
    return out
  }

  return {
    width,
    height,
    points: stops.map((s, i) => ({ index: s.index, x: round(toX(xs[i]!)), y: round(toY(ys[i]!)) })),
    meridians: lines(lngW, lngE).map((deg) => ({ deg, x: round(toX(deg * k)) })),
    parallels: lines(latS, latN).map((deg) => ({ deg, y: round(toY(-deg)) })),
  }
}
