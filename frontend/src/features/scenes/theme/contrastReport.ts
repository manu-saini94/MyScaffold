/**
 * The contrast check the theme editor shows (docs/our-world-plan.md, Phase 6): for each mode, every text colour the
 * engine derives (readableText.ts) against every tone text sits on, and whether the engine kept the theme's own colour,
 * nudged it toward the text, or replaced it. Mirrored on the server by com.ourstory.admin.ThemeContrast; the two are
 * pinned together by backend/src/test/resources/contrast-parity.json.
 */
import { contrastRatio } from '../../../styles/contrast'
import type { Mode } from '../../../themes/registry'
import { backgroundTones } from './cssFromTheme'
import { AA, accentInk, headingInks, hexOf, mixHex, mutedText, onAccent, readableText, rgbOf, textTones } from './readableText'
import type { ThemeDefinition } from './schema'

export const CONTRAST_ROLES = ['text', 'muted', 'link', 'button', 'heading1', 'heading2'] as const
export type ContrastRole = (typeof CONTRAST_ROLES)[number]
/** kept: the theme's own colour; nudged: mixed toward the text until it reads; replaced: black, white or the text. */
export type ContrastChange = 'kept' | 'nudged' | 'replaced'

export interface Tone {
  name: string
  colour: string
}

export interface RoleCheck {
  role: ContrastRole
  /** The colour the theme asks for (the designed muted mix for `muted`, the better palette candidate for `button`). */
  own: string
  /** The colour the engine paints. */
  used: string
  change: ContrastChange
  against: { tone: string; colour: string; ratio: number }[]
  /** The weakest ratio of `used`. */
  min: number
  /** The weakest ratio the theme's own colour would have had. */
  ownMin: number
}

export interface ModeReport {
  mode: Mode
  tones: Tone[]
  roles: RoleCheck[]
  /** The body text reads (AA) on every tone. */
  readable: boolean
}

export interface ContrastWarning {
  mode: Mode
  role: ContrastRole
  change: Exclude<ContrastChange, 'kept'>
  own: string
  used: string
}

export interface ContrastReport {
  light: ModeReport
  dark: ModeReport
  warnings: ContrastWarning[]
  /** Nothing passes: in some mode not even black or white reads on every tone (the server refuses such a palette). */
  unreadable: boolean
}

/** The designed muted tone: 70% text, 30% page (readableText.ts starts there). */
const MUTED_DESIGN = 70

function toneNames(theme: ThemeDefinition, mode: Mode): string[] {
  const extra = backgroundTones(theme.background, mode)
  const kind = theme.background.type
  // the same names as ThemeContrast.java (pinned by contrast-parity.json)
  const names = extra.map((_, i) => (kind === 'gradient' ? `stop ${i + 1}` : kind === 'live' ? `wallpaper ${i + 1}` : 'background'))
  return ['bg', 'bgAlt', 'surface', ...names]
}

function check(role: ContrastRole, own: string, used: string, change: ContrastChange, tones: readonly Tone[]): RoleCheck {
  const against = tones.map((t) => ({ tone: t.name, colour: t.colour, ratio: contrastRatio(used, t.colour) }))
  const ownMin = Math.min(...tones.map((t) => contrastRatio(own, t.colour)))
  return { role, own, used, change, against, min: Math.min(...against.map((a) => a.ratio)), ownMin }
}

const inkChange = (own: string, used: string, text: string): ContrastChange =>
  used === own ? 'kept' : used === text ? 'replaced' : 'nudged'

function modeReport(theme: ThemeDefinition, mode: Mode): ModeReport {
  const p = theme.palette[mode]
  const colours = textTones(p, backgroundTones(theme.background, mode))
  const tones = toneNames(theme, mode).map((name, i) => ({ name, colour: colours[i]! }))
  const ownText = hexOf(rgbOf(p.text))
  const text = readableText(p, colours)
  const designedMuted = mixHex(text, p.bg, MUTED_DESIGN)
  const muted = mutedText(p, colours)
  const link = accentInk(p, colours)
  const [heading1, heading2] = headingInks(p, colours)
  const ownAccent = hexOf(rgbOf(p.accent))
  const ownAccent2 = hexOf(rgbOf(p.accent2))
  const page = hexOf(rgbOf(p.bg))
  const ownButton = contrastRatio(page, link) >= contrastRatio(text, link) ? page : text
  const button = onAccent(p, colours)
  const fill = [{ name: 'button fill', colour: link }]

  const roles = [
    check('text', ownText, text, text === ownText ? 'kept' : 'replaced', tones),
    check('muted', designedMuted, muted, muted === designedMuted ? 'kept' : muted === text ? 'replaced' : 'nudged', tones),
    check('link', ownAccent, link, inkChange(ownAccent, link, text), tones),
    check('button', ownButton, button, button === ownButton ? 'kept' : 'replaced', fill),
    check('heading1', ownAccent, heading1, inkChange(ownAccent, heading1, text), tones),
    check('heading2', ownAccent2, heading2, inkChange(ownAccent2, heading2, text), tones),
  ]
  return { mode, tones, roles, readable: roles[0]!.min >= AA }
}

/** The full check of `theme` in both modes (pure; the editor recomputes it on every change). */
export function contrastReport(theme: ThemeDefinition): ContrastReport {
  const light = modeReport(theme, 'light')
  const dark = modeReport(theme, 'dark')
  const warnings = [light, dark].flatMap((m) =>
    m.roles.flatMap((r) => (r.change === 'kept' ? [] : [{ mode: m.mode, role: r.role, change: r.change, own: r.own, used: r.used }])),
  )
  return { light, dark, warnings, unreadable: !light.readable || !dark.readable }
}
