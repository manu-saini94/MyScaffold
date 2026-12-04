import { createContext, useContext, type CSSProperties } from 'react'
import type { Mode } from '../../../themes/registry'
import { scopeTokens } from './cssFromTheme'
import type { ThemeDefinition } from './schema'

/**
 * A chapter's look for the parts of it that portal to <body> (the letter dialog, the sealed letters, the lightbox):
 * outside the scope element they would show the site colours. Their own root carries the scope's tokens inline and
 * the scope attribute, so it is a scope of its own and nothing leaks to <body>.
 */
export interface SceneLook {
  'data-theme-scope': ''
  style: CSSProperties
}

export function sceneLook(theme: ThemeDefinition, mode: Mode): SceneLook {
  // tokens only: each root sets its own colours (the lightbox paints night-ink on its scrim)
  return { 'data-theme-scope': '', style: scopeTokens(theme, mode) as CSSProperties }
}

export const SceneLookContext = createContext<SceneLook | null>(null)

/** The look of the chapter around the caller, or null outside a themed chapter (the site look). */
export function useSceneLook(): SceneLook | null {
  return useContext(SceneLookContext)
}
