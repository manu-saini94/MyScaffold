import { describe, expect, it } from 'vitest'
import { contrastReport } from './contrastReport'
import type { ThemeDefinition } from './schema'

/** A theme whose light text fails (4.48:1 on white) and whose red accent is too faint; its dark side reads as is. */
const KNOWN = {
  palette: {
    light: { bg: '#ffffff', bgAlt: '#ffffff', surface: '#fff4e8', accent: '#ff0000', accent2: '#0000ff', text: '#777777', glow: '#ff0000' },
    dark: { bg: '#000000', bgAlt: '#000000', surface: '#111111', accent: '#ffcc00', accent2: '#ff88cc', text: '#ffffff', glow: '#ffcc00' },
  },
  background: { type: 'solid', value: { light: '#fff4e8', dark: '#000000' } },
  ambient: { layer: 'none', density: 0.5, speed: 1, params: null },
  overlays: [],
  defaultTransition: 'crossfade',
  motion: 'medium',
} as ThemeDefinition

const role = (report: ReturnType<typeof contrastReport>, mode: 'light' | 'dark', name: string) =>
  report[mode].roles.find((r) => r.role === name)!

describe('contrastReport', () => {
  const report = contrastReport(KNOWN)

  it('checks against bg, bgAlt, surface and the background colour, as painted', () => {
    expect(report.light.tones).toEqual([
      { name: 'bg', colour: '#ffffff' },
      { name: 'bgAlt', colour: '#ffffff' },
      { name: 'surface', colour: '#fff4e8' },
      { name: 'background', colour: '#fff4e8' },
    ])
  })

  it('replaces failing text with black and reports its ratio on every tone', () => {
    const text = role(report, 'light', 'text')
    expect([text.own, text.used, text.change]).toEqual(['#777777', '#000000', 'replaced'])
    expect(text.against.map((a) => a.tone)).toEqual(['bg', 'bgAlt', 'surface', 'background'])
    expect(text.against[0]!.ratio).toBeCloseTo(21, 10)
    expect(text.min).toBeCloseTo(19.357512498565402, 10)
    expect(text.ownMin).toBeCloseTo(4.127841550824516, 10)
  })

  it('keeps the designed muted text (70% text) when it reads', () => {
    const muted = role(report, 'light', 'muted')
    expect([muted.own, muted.used, muted.change]).toEqual(['#4d4d4d', '#4d4d4d', 'kept'])
    expect(muted.min).toBeCloseTo(7.79202817816274, 10)
  })

  it('nudges the faint accent toward the text for links and the first heading stop', () => {
    for (const name of ['link', 'heading1']) {
      const ink = role(report, 'light', name)
      expect([ink.own, ink.used, ink.change]).toEqual(['#ff0000', '#e00000', 'nudged'])
      expect(ink.min).toBeCloseTo(4.642691988618861, 10)
    }
    const second = role(report, 'light', 'heading2')
    expect([second.used, second.change]).toEqual(['#0000ff', 'kept'])
    expect(second.min).toBeCloseTo(7.920422462588135, 10)
  })

  it('puts the palette bg on the accent button when it reads better than the text', () => {
    const button = role(report, 'light', 'button')
    expect([button.own, button.used, button.change]).toEqual(['#ffffff', '#ffffff', 'kept'])
    expect(button.against).toEqual([{ tone: 'button fill', colour: '#e00000', ratio: expect.closeTo(5.036625019264309, 10) }])
  })

  it('lists every adjusted colour as a warning, and a fixable palette is readable', () => {
    expect(report.warnings).toEqual([
      { mode: 'light', role: 'text', change: 'replaced', own: '#777777', used: '#000000' },
      { mode: 'light', role: 'link', change: 'nudged', own: '#ff0000', used: '#e00000' },
      { mode: 'light', role: 'heading1', change: 'nudged', own: '#ff0000', used: '#e00000' },
    ])
    expect(report.dark.roles.every((r) => r.change === 'kept')).toBe(true)
    expect([report.light.readable, report.dark.readable, report.unreadable]).toEqual([true, true, false])
  })

  it('a palette where neither black nor white reads everywhere is unreadable', () => {
    const clash = { ...KNOWN, palette: { ...KNOWN.palette, dark: { ...KNOWN.palette.dark, bg: '#ffffff', surface: '#000000' } } }
    const result = contrastReport(clash)
    expect(result.dark.readable).toBe(false)
    expect(result.unreadable).toBe(true)
    expect(role(result, 'dark', 'text').min).toBeLessThan(4.5)
  })

  it('names gradient stops one by one, composited onto bg', () => {
    const gradient = {
      ...KNOWN,
      background: {
        type: 'gradient',
        value: {
          light: { kind: 'linear', angle: 90, stops: [{ color: '#ffffff', at: 0 }, { color: '#00000080', at: 100 }] },
          dark: { kind: 'linear', angle: 90, stops: [{ color: '#000000', at: 0 }, { color: '#111111', at: 100 }] },
        },
      },
    } as ThemeDefinition
    expect(contrastReport(gradient).light.tones.slice(3)).toEqual([
      { name: 'stop 1', colour: '#ffffff' },
      { name: 'stop 2', colour: '#7f7f7f' },
    ])
  })
})
