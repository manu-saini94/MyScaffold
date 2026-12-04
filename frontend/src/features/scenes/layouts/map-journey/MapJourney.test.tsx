// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { installDomStubs, moment, showAll } from '../../../world/test-support'
import { focusedName, focusOn, preferReducedMotion, renderLayout } from '../shared/testSupport'
import MapJourney, { journeyPath } from './index'
import { MAP_JOURNEY_DEFAULTS } from './params'

beforeEach(() => installDomStubs())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const at = (i: number, place: string, lat: number | null, lng: number | null) => ({ ...moment(i), place, lat, lng })
const TRIP = [at(1, 'Sample harbour', 12.97, 77.59), at(2, 'Sample hills', 19.07, 72.87), at(3, 'Somewhere', null, null), at(4, 'Sample city', 28.61, 77.2)]

describe('map journey layout', () => {
  it('a stop for each moment with coordinates, a legend of the places, the rest elsewhere', () => {
    renderLayout(MapJourney, TRIP, MAP_JOURNEY_DEFAULTS)
    const stops = within(screen.getByRole('list', { name: 'Stops on the map' })).getAllByRole('button')
    expect(stops.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Open Moment 1, stop 1 of 3',
      'Open Moment 2, stop 2 of 3',
      'Open Moment 4, stop 3 of 3',
    ])
    expect(within(screen.getByRole('list', { name: 'The places' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringContaining('Sample harbour'),
      expect.stringContaining('Sample hills'),
      expect.stringContaining('Sample city'),
    ])
    expect(within(screen.getByRole('region', { name: 'Elsewhere' })).getByRole('button', { name: 'Open Moment 3' })).toBeTruthy()
  })

  it('draws everything itself: no image tiles, no outside links, a dashed path in story order', () => {
    const { container } = renderLayout(MapJourney, TRIP, MAP_JOURNEY_DEFAULTS)
    const svg = container.querySelector('svg')!
    expect(svg.querySelector('image, use, foreignObject')).toBeNull()
    expect(svg.innerHTML).not.toMatch(/https?:|href=/)
    const path = svg.querySelector('path[mask]')!
    expect(path.getAttribute('d')).toMatch(/^M[\d.]+ [\d.]+ Q/)
    expect(path.getAttribute('mask')).toBe(`url(#${svg.querySelector('mask')!.id})`)
  })

  it('the path bends between stops, alternating sides', () => {
    expect(journeyPath([{ index: 0, x: 0, y: 0 }, { index: 1, x: 100, y: 0 }, { index: 2, x: 200, y: 0 }])).toBe('M0 0 Q50 18 100 0 Q150 -18 200 0')
  })

  it('without the path line, no path', () => {
    const { container } = renderLayout(MapJourney, TRIP, { ...MAP_JOURNEY_DEFAULTS, pathLine: false })
    expect(container.querySelector('path[mask]')).toBeNull()
  })

  it('fewer than two stops draws the timeline instead', () => {
    const { container } = renderLayout(MapJourney, [at(1, 'One place', 10, 10), at(2, 'Two', null, null)], MAP_JOURNEY_DEFAULTS)
    expect(container.querySelector('svg')).toBeNull()
    expect(screen.getAllByRole('listitem').map((li) => li.dataset.side)).toEqual(['start', 'end'])
  })

  it('stops are one Tab stop; the arrows walk the journey; a press opens the photo', () => {
    const { container, onOpenPhoto } = renderLayout(MapJourney, TRIP, MAP_JOURNEY_DEFAULTS)
    focusOn(screen.getByRole('button', { name: 'Open Moment 1, stop 1 of 3' }))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focusedName()).toBe('Open Moment 2, stop 2 of 3')
    expect(container.querySelector('li[data-active]')!.textContent).toContain('Sample hills') // the legend follows
    fireEvent.click(document.activeElement!)
    expect(onOpenPhoto).toHaveBeenCalledWith(1)
  })

  it('finishes once at its end', () => {
    const { onFinished } = renderLayout(MapJourney, TRIP, MAP_JOURNEY_DEFAULTS)
    showAll()
    showAll()
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('under reduced motion the path is drawn at once', () => {
    preferReducedMotion()
    const { container } = renderLayout(MapJourney, TRIP, MAP_JOURNEY_DEFAULTS)
    expect(container.querySelector('[data-reduced]')).not.toBeNull()
    const scss = readFileSync(resolve(process.cwd(), 'src/features/scenes/layouts/map-journey/MapJourney.module.scss'), 'utf8')
    expect(scss).toMatch(/@include reduced-motion \{\s*stroke-dashoffset: 0;\s*animation: none;/)
  })
})
