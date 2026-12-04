import type { ThemeDefinition } from '../../scenes/theme/schema'
import { ColourField, Section } from '../sceneControls'
import type { SceneDraft } from '../sceneDraft'
import scenes from '../Scenes.module.scss'

export interface ThemeSectionProps {
  draft: SceneDraft<ThemeDefinition>
  disabled: boolean
}

export const MODES = ['light', 'dark'] as const
export const modeName = (mode: (typeof MODES)[number]) => (mode === 'light' ? 'Light' : 'Dark')

const KEYS = ['bg', 'bgAlt', 'surface', 'accent', 'accent2', 'text', 'glow'] as const

/** The seven palette colours, for the light and the dark look (decision D7). */
export function ThemePaletteSection({ draft, disabled }: ThemeSectionProps) {
  return (
    <Section title="Palette" disabled={disabled}>
      <div className={scenes.modes}>
        {MODES.map((mode) => (
          <div key={mode} className={scenes.colours} role="group" aria-label={`${modeName(mode)} palette`}>
            {KEYS.map((key) => (
              <ColourField
                key={key}
                label={`${modeName(mode)} ${key}`}
                value={draft.value.palette[mode][key]}
                error={draft.fieldErrors[`palette.${mode}.${key}`]}
                onChange={(hex) => draft.edit(['palette', mode, key], hex)}
              />
            ))}
          </div>
        ))}
      </div>
    </Section>
  )
}
