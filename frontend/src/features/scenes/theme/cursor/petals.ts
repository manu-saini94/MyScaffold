/** The rose petal trail: red and white petals tossed from the pointer, tumbling and swaying down as they fade. */
import type { Colours, Mote, TrailStyle } from './trail'

const LIFE = 1.9
/** Longer lived than a sparkle, so shed less often: about two dozen petals in the air at once. */
const EVERY_MS = 70

const between = (min: number, max: number) => min + Math.random() * (max - min)

function make(x: number, y: number): Mote {
  return {
    x: x + between(-6, 6),
    y: y + between(-4, 8),
    vx: between(-28, 28),
    vy: between(-30, 6),
    life: LIFE,
    size: between(6.5, 11),
    // a white petal; otherwise red
    tint: Math.random() < 0.5,
    flutter: {
      angle: between(0, Math.PI * 2),
      spin: between(-2.2, 2.2),
      phase: between(0, Math.PI * 2),
      rate: between(2.6, 5.5),
      sway: between(18, 46),
      fall: between(60, 105),
    },
  }
}

/** The toss gives way to a slow terminal fall; the sideways drift follows the petal's own flutter. */
function steer(m: Mote, dt: number) {
  const f = m.flutter!
  f.phase += f.rate * dt
  f.angle += f.spin * dt
  m.vy += (f.fall - m.vy) * Math.min(1, 1.8 * dt)
  m.vx *= 1 - Math.min(1, 0.8 * dt)
  m.x += Math.sin(f.phase * 0.7) * f.sway * dt
}

/** One petal around (0,0): narrow at the base, broad and softly notched at the tip. */
function outline(ctx: CanvasRenderingContext2D, s: number) {
  ctx.beginPath()
  ctx.moveTo(0, s)
  ctx.bezierCurveTo(-s * 0.9, s * 0.55, -s * 1.1, -s * 0.65, -s * 0.45, -s * 0.9)
  ctx.quadraticCurveTo(-s * 0.15, -s * 1.05, 0, -s * 0.76)
  ctx.quadraticCurveTo(s * 0.15, -s * 1.05, s * 0.45, -s * 0.9)
  ctx.bezierCurveTo(s * 1.1, -s * 0.65, s * 0.9, s * 0.55, 0, s)
}

/** The shaded side of the cup: from the base up the middle and back down the right edge. */
function cup(ctx: CanvasRenderingContext2D, s: number) {
  ctx.beginPath()
  ctx.moveTo(0, s)
  ctx.quadraticCurveTo(s * 0.2, 0, 0, -s * 0.76)
  ctx.quadraticCurveTo(s * 0.15, -s * 1.05, s * 0.45, -s * 0.9)
  ctx.bezierCurveTo(s * 1.1, -s * 0.65, s * 0.9, s * 0.55, 0, s)
}

/** `accent` is the red rose, `glow` the white one; each is shaded with the other, and both keep a red rim. */
function paint(ctx: CanvasRenderingContext2D, m: Mote, left: number, colours: Colours) {
  const f = m.flutter!
  const alpha = Math.min(1, left * 1.7)
  const turn = Math.cos(f.phase)
  ctx.save()
  ctx.translate(m.x, m.y)
  ctx.rotate(f.angle)
  // turning over in the air: the petal narrows edge-on but never vanishes
  ctx.scale(1, (turn < 0 ? -1 : 1) * Math.max(0.18, Math.abs(turn)))
  ctx.globalAlpha = alpha * 0.92
  ctx.fillStyle = m.tint ? colours.glow : colours.accent
  outline(ctx, m.size)
  ctx.fill()
  // the rim keeps a white petal readable on an ivory page
  ctx.globalAlpha = alpha * 0.55
  ctx.strokeStyle = colours.accent
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.globalAlpha = alpha * 0.24
  ctx.fillStyle = m.tint ? colours.accent : colours.glow
  cup(ctx, m.size)
  ctx.fill()
  ctx.restore()
}

export const petals: TrailStyle = { life: LIFE, everyMs: EVERY_MS, make, steer, paint }
