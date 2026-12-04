// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { contrastReport } from '../scenes/theme/contrastReport'
import { sceneThemeSchema } from '../scenes/theme/schema'
import { ContrastPanel } from './ContrastPanel'

const THEMES = resolve(process.cwd(), '../backend/src/main/resources/scenes/themes')
const TWILIGHT = sceneThemeSchema.parse(JSON.parse(readFileSync(resolve(THEMES, 'twilight-blend.json'), 'utf8'))).definition

afterEach(cleanup)

describe('ContrastPanel', () => {
  it('each mode table scrolls in a labelled region a keyboard can reach', () => {
    render(<ContrastPanel report={contrastReport(TWILIGHT)} />)
    for (const mode of ['Light', 'Dark']) {
      const region = screen.getByRole('region', { name: `${mode} mode contrast, AA needs 4.5:1` })
      expect(region.getAttribute('tabindex')).toBe('0')
      expect(within(region).getByRole('table')).toBeTruthy()
    }
  })

  it("puts the engine's verdict right after the painted colour, before the tones", () => {
    render(<ContrastPanel report={contrastReport(TWILIGHT)} />)
    const table = screen.getAllByRole('table')[0]!
    const headers = within(table).getAllByRole('columnheader').map((h) => h.textContent)
    expect(headers.slice(0, 4)).toEqual(['Colour', 'Painted', 'Engine', 'bg'])
    const textRow = within(table).getByRole('rowheader', { name: 'Text' }).closest('tr')!
    expect(within(textRow).getAllByRole('cell')[1]!.textContent).toBe('Kept')
  })
})
