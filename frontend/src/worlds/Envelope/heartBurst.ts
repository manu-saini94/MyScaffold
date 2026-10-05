// canvas-confetti loads on first use, inside this layout's chunk only.
const HEART_PATH =
  'M167 72c19,-38 37,-56 75,-56 42,0 76,33 76,75 0,76 -76,151 -151,227 -76,-76 -151,-151 -151,-227 0,-42 33,-75 75,-75 38,0 57,18 76,56z'
const COLOR_TOKENS = ['--accent', '--accent-2', '--romance-1', '--gold', '--gold-3']
let instance: import('canvas-confetti').CreateTypes | undefined

/**
 * The confetti palette, read from the theme tokens at fire time. canvas-confetti only parses hex, so each token is
 * resolved by a probe element inside the active theme scope and converted. Tokens that do not resolve are skipped.
 */
function tokenColors(): string[] | undefined {
  if (typeof document === 'undefined') return undefined
  const scope = document.querySelector('[data-world-theme]') ?? document.documentElement
  const probe = document.createElement('span')
  scope.appendChild(probe)
  const colors: string[] = []
  for (const token of COLOR_TOKENS) {
    probe.style.color = `var(${token})`
    const resolved = getComputedStyle(probe).color
    const channels = resolved.match(/[\d.]+/g)?.slice(0, 3).map(Number)
    if (!channels || channels.length < 3) continue
    // rgb(r, g, b) is 0..255; color(srgb r g b) is 0..1
    const scale = resolved.startsWith('color(') ? 255 : 1
    colors.push(`#${channels.map((c) => Math.round(c * scale).toString(16).padStart(2, '0')).join('')}`)
  }
  probe.remove()
  return colors.length > 0 ? colors : undefined
}

/** Heart-shaped confetti from a point given in viewport fractions (0..1). Off for reduced motion; never throws. */
export async function heartBurst(origin: { x: number; y: number }): Promise<void> {
  try {
    const { default: lib } = await import('canvas-confetti')
    // No web worker: the default instance loads one from a blob: URL, which the CSP (script-src 'self') blocks.
    instance ??= lib.create(undefined, { useWorker: false, resize: true })
    const confetti = instance
    const heart = lib.shapeFromPath({ path: HEART_PATH })
    const base = { origin, shapes: [heart], colors: tokenColors(), disableForReducedMotion: true, zIndex: 40, ticks: 220 }
    void confetti({ ...base, particleCount: 46, spread: 80, startVelocity: 34, scalar: 2.2, gravity: 0.75 })
    void confetti({ ...base, particleCount: 28, spread: 130, startVelocity: 22, scalar: 1.4, gravity: 0.6, drift: 0.2 })
  } catch {
    // decoration only: a missing chunk or Path2D must never break the proposal
  }
}
