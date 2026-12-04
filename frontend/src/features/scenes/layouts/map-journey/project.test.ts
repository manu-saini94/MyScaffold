import { describe, expect, it } from 'vitest'
import { moment } from '../../../world/test-support'
import { graticuleStep, project, stopsOf, unwrapLongitudes } from './project'

const at = (i: number, lat: number | null, lng: number | null) => ({ ...moment(i), lat, lng })

describe('map journey projection', () => {
  it('keeps the moments with valid coordinates, in story order', () => {
    const stops = stopsOf([at(1, 12.97, 77.59), at(2, null, null), at(3, 19.07, 72.87), at(4, 95, 10), at(5, 28.61, 77.2)])
    expect(stops.map((s) => s.index)).toEqual([0, 2, 4])
  })

  it('fits the stops inside the padding, centred, west to the left and north up', () => {
    const p = project(stopsOf([at(1, 12.97, 77.59), at(2, 19.07, 72.87), at(3, 28.61, 77.2)]))
    expect(p.width).toBe(1000)
    for (const pt of p.points) {
      expect(pt.x).toBeGreaterThanOrEqual(1000 * 0.14 - 0.1)
      expect(pt.x).toBeLessThanOrEqual(1000 * 0.86 + 0.1)
      expect(pt.y).toBeGreaterThanOrEqual(p.height * 0.14 - 0.1)
      expect(pt.y).toBeLessThanOrEqual(p.height * 0.86 + 0.1)
    }
    const [south, west, north] = p.points
    expect(west!.x).toBeLessThan(south!.x) // 72.87°E is west of 77.59°E
    expect(north!.y).toBeLessThan(south!.y) // 28.61°N is above 12.97°N
  })

  it('a box never gets extreme: its height stays between 0.55 and 1.1 of its width', () => {
    expect(project(stopsOf([at(1, 0, 0), at(2, 0, 40)])).height).toBe(550)
    expect(project(stopsOf([at(1, 0, 0), at(2, 40, 0)])).height).toBe(1100)
  })

  it('two stops in one place still project (no division by zero)', () => {
    const p = project(stopsOf([at(1, 48.85, 2.35), at(2, 48.85, 2.35)]))
    expect(p.points.every((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y))).toBe(true)
  })

  it('a journey across the antimeridian stays short: Fiji to Samoa goes east, not round the world', () => {
    const p = project(stopsOf([at(1, -18.14, 178.44), at(2, -13.83, -171.76)]))
    const [fiji, samoa] = p.points
    expect(samoa!.x).toBeGreaterThan(fiji!.x)
    // about 10 degrees apart: the box is wider than it is tall, and both stops sit inside the padding
    expect(p.height).toBeLessThan(p.width)
    expect(fiji!.x).toBeGreaterThanOrEqual(1000 * 0.14 - 0.1)
    expect(samoa!.x).toBeLessThanOrEqual(1000 * 0.86 + 0.1)
  })

  it('cuts the circle at its widest empty gap: a London, New York, Tokyo trip keeps its plain span', () => {
    const plain = [-0.13, -74.01, 139.69]
    const unwrapped = unwrapLongitudes(plain)
    const span = (v: number[]) => Math.max(...v) - Math.min(...v)
    expect(span(unwrapped)).toBeLessThanOrEqual(span(plain))
    expect(unwrapped).toEqual(plain)
    expect(unwrapLongitudes([178.44, -171.76])).toEqual([178.44, 188.24])
    expect(unwrapLongitudes([])).toEqual([])
  })

  it('draws the graticule at round degrees inside the box', () => {
    expect(graticuleStep(16)).toBe(5)
    expect(graticuleStep(0.3)).toBe(0.1)
    const p = project(stopsOf([at(1, 12.97, 77.59), at(2, 28.61, 77.2)]))
    expect(p.parallels.length).toBeGreaterThan(1)
    expect(p.parallels.every((l) => l.y >= 0 && l.y <= p.height)).toBe(true)
    expect(p.meridians.every((l) => l.x >= 0 && l.x <= p.width)).toBe(true)
  })
})
