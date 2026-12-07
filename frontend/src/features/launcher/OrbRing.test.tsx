// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { LazyMotion, domMax } from 'motion/react'
import { chooseMode } from '../../themes/layers'
import { readOrbRing, MOTIF_REACH, RING_REACH, ringGeometry } from './ringTheme'
import { WorldOrb } from './WorldOrb'
import { WORLDS_MOCK } from './worldsMock'
import { scatterOrbs } from './scatter'

afterEach(() => {
  cleanup()
  act(() => chooseMode('light'))
})

const THEME = {
  definition: {
    palette: {
      light: { accent: '#c2185b', accent2: '#9a7424', glow: '#d9607e' },
      dark: { accent: '#ff6f9c', accent2: '#e6c36a', glow: '#ff9fb8' },
    },
    ambient: { layer: 'petals' },
    cursor: 'trail-sparkles',
  },
}

function renderOrb({ locked = false, progress = 0 } = {}) {
  const world = { ...WORLDS_MOCK[0]!, ring: readOrbRing(THEME, null) }
  render(
    <LazyMotion features={domMax} strict>
      <WorldOrb
        world={world}
        orb={{ key: world.slug, x: 80, y: 80, r: 60, slot: 0 }}
        index={0}
        locked={locked}
        shared={false}
        progress={progress}
        covered={false}
        align="center"
        onOpen={vi.fn()}
        onHover={vi.fn()}
      />
    </LazyMotion>,
  )
  const slot = document.querySelector<HTMLElement>('[data-orb]')!.closest<HTMLElement>('[style*="--ring-a"]')!
  return { slot }
}

const motifs = () => [...document.querySelectorAll('[data-motif]')].map((el) => el.getAttribute('data-motif'))

describe('WorldOrb themed ring', () => {
  it('colours the ring from the theme for the current mode, and follows the toggle', () => {
    const { slot } = renderOrb()
    expect(slot.style.getPropertyValue('--ring-a')).toBe('#c2185b')
    act(() => chooseMode('dark'))
    expect(slot.style.getPropertyValue('--ring-a')).toBe('#ff6f9c')
  })

  it("decorates the ring with the theme's motifs, hidden from assistive tech", () => {
    renderOrb()
    expect(motifs()).toEqual(['petal', 'sparkle', 'petal'])
    document.querySelectorAll('svg').forEach((svg) => expect(svg.getAttribute('aria-hidden')).toBe('true'))
  })

  it('a locked world keeps its theme ring but shows no progress', () => {
    renderOrb({ locked: true, progress: 0.5 })
    expect(motifs()).toHaveLength(3)
    expect(document.querySelector('[data-progress]')).toBeNull()
    expect(document.body.textContent).not.toContain('% seen')
  })

  it('shows the arc and the label only once something has been seen', () => {
    renderOrb()
    expect(document.querySelector('[data-progress]')).toBeNull()
    expect(document.body.textContent).not.toContain('% seen')
    cleanup()
    renderOrb({ progress: 0.38 })
    expect(document.querySelector('[data-progress]')?.getAttribute('stroke-dasharray')).toBe('0.38 1')
    expect(document.body.textContent).toContain('38% seen')
  })
})

describe('ring geometry', () => {
  // two neighbours may be only the scatter gap apart: each ring gets half of it
  it('stays within half the scatter gap outside the disc', () => {
    const { orbs } = scatterOrbs(['a', 'b', 'c', 'd', 'e', 'f'], 354, 480)
    for (const orb of orbs) {
      const g = ringGeometry(Math.round(orb.r * 2))
      const disc = Math.round(orb.r * 2) / 2
      expect(g.ringRadius + g.arcWidth / 2 - disc).toBeLessThanOrEqual(RING_REACH)
      expect(g.motifRadius + MOTIF_REACH - disc).toBeLessThanOrEqual(RING_REACH)
    }
    expect(RING_REACH * 2).toBeLessThanOrEqual(14)
  })

  it('a dashed rim closes on a whole number of repeats', () => {
    const g = ringGeometry(120)
    expect(g.repeats(22)).toBe(Math.round((2 * Math.PI * g.ringRadius) / 22))
    expect(ringGeometry(1).repeats(10_000)).toBe(1)
  })
})
