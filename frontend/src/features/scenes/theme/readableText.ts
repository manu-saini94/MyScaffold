/**
 * Text colours the engine derives from a theme's palette so that they are readable by construction (WCAG AA, 4.5:1)
 * on every tone text can sit on in a chapter: the page bg, bgAlt, surface and the background gradient's stops, the
 * translucent ones composited onto bg first. Derived: the text itself (black or white when the theme's own fails), the
 * muted text, the link accent, the two heading-gradient stops and the text on accent buttons. Palette colours are the
 * schema's hex or rgb() strings. Pure functions, shared by the engine and the tests.
 */
import { contrastRatio } from '../../../styles/contrast'
import type { ThemeDefinition } from './schema'

type Palette = ThemeDefinition['palette']['light']
type Rgb = readonly [number, number, number]

export const AA = 4.5
/** The faintest muted text tried: 70% text, 30% background (the site's own muted tones sit near 72%). */
const MUTED_START = 70
const WHITE = '#ffffff'
const BLACK = '#000000'

/** `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb(r, g, b)` or `rgba(r, g, b, a)` as 0..255 channels (alpha dropped). */
export function rgbOf(colour: string): Rgb {
  const fn = /^rgba?\( *(\d{1,3}) *, *(\d{1,3}) *, *(\d{1,3})/.exec(colour)
  if (fn) return [Number(fn[1]), Number(fn[2]), Number(fn[3])]
  const hex = colour.slice(1)
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex.slice(0, 6)
  const channel = (at: number) => parseInt(full.slice(at, at + 2), 16)
  return [channel(0), channel(2), channel(4)]
}

/** The alpha of a colour, 0..1 (1 when it has none). */
export function alphaOf(colour: string): number {
  const fn = /^rgba\( *\d{1,3} *, *\d{1,3} *, *\d{1,3} *, *([0-9.]+) *\)$/.exec(colour)
  if (fn) return Number(fn[1])
  return colour.length === 9 ? parseInt(colour.slice(7, 9), 16) / 255 : 1
}

export function hexOf([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`
}

/** `a` weighted `percent`, `b` the rest, in sRGB: what CSS `color-mix(in srgb, a percent%, b)` paints. */
export function mixHex(a: string, b: string, percent: number): string {
  const x = rgbOf(a)
  const y = rgbOf(b)
  const w = percent / 100
  const channel = (i: 0 | 1 | 2) => x[i] * w + y[i] * (1 - w)
  return hexOf([channel(0), channel(1), channel(2)])
}

/** `colour` as it paints over the opaque `under` (its alpha is the weight). */
export function over(colour: string, under: string): string {
  return mixHex(colour, under, alphaOf(colour) * 100)
}

/**
 * The tones text sits on inside a chapter: the page, its alternate band, the cards and `extra` (the background's
 * gradient stops), each as painted over the page.
 */
export function textTones(p: Palette, extra: readonly string[] = []): string[] {
  const page = hexOf(rgbOf(p.bg))
  return [page, ...[p.bgAlt, p.surface, ...extra].map((c) => over(c, page))]
}

const readsOn = (colour: string, tones: readonly string[]) => tones.every((tone) => contrastRatio(colour, tone) >= AA)
const weakest = (colour: string, tones: readonly string[]) => Math.min(...tones.map((tone) => contrastRatio(colour, tone)))

/** The theme's text when it reads on every tone; else black or white, whichever reads better on the weakest one. */
export function readableText(p: Palette, tones: readonly string[] = textTones(p)): string {
  const text = hexOf(rgbOf(p.text))
  if (readsOn(text, tones)) return text
  return weakest(BLACK, tones) >= weakest(WHITE, tones) ? BLACK : WHITE
}

/**
 * Muted text: the text mixed toward the background, as faint as AA still allows on every tone. At worst it is the
 * readable text itself.
 */
export function mutedText(p: Palette, tones: readonly string[] = textTones(p)): string {
  const text = readableText(p, tones)
  for (let percent = MUTED_START; percent < 100; percent += 2) {
    const muted = mixHex(text, p.bg, percent)
    if (readsOn(muted, tones)) return muted
  }
  return text
}

/**
 * `colour` as text: itself when it reads on every tone, else mixed toward the readable text until it does (the text
 * always does). The link accent and both heading-gradient stops go through this.
 */
export function inkOf(colour: string, p: Palette, tones: readonly string[] = textTones(p)): string {
  const text = readableText(p, tones)
  for (let percent = 100; percent > 0; percent -= 4) {
    const ink = mixHex(colour, text, percent)
    if (readsOn(ink, tones)) return ink
  }
  return text
}

/** The accent as the site's `--accent` inside a chapter, where it colours links and fills buttons. */
export function accentInk(p: Palette, tones: readonly string[] = textTones(p)): string {
  return inkOf(p.accent, p, tones)
}

/**
 * The heading gradient's two stops (accent, accent2). Headings start at 1.4rem, under the 24px "large text" size, so
 * they need the full 4.5:1, not 3:1.
 */
export function headingInks(p: Palette, tones: readonly string[] = textTones(p)): [string, string] {
  return [inkOf(p.accent, p, tones), inkOf(p.accent2, p, tones)]
}

/**
 * The colour of text on an accent-filled button (the button fills with `accentInk`): the palette's own bg or text,
 * whichever reads better on it, when that reaches AA; otherwise white or black, whichever is stronger (one of the two
 * always reaches 4.5:1).
 */
export function onAccent(p: Palette, tones: readonly string[] = textTones(p)): string {
  const fill = accentInk(p, tones)
  const [best] = [hexOf(rgbOf(p.bg)), readableText(p, tones)].sort((a, b) => contrastRatio(b, fill) - contrastRatio(a, fill))
  if (contrastRatio(best!, fill) >= AA) return best!
  return contrastRatio(WHITE, fill) >= contrastRatio(BLACK, fill) ? WHITE : BLACK
}
