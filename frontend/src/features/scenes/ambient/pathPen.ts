/**
 * Batched particle drawing for a software canvas, where every canvas call costs, not the pixels. A Pen traces a
 * particle's shape into the context's CURRENT path with the particle's own turn, place and squash applied in JS (the
 * canvas transform is never touched), and drawGroups gathers all the particles of one colour and opacity step into one
 * path and fills (or strokes) it once. A frame then costs a handful of calls however many particles there are.
 */

/** An affine matrix [a, b, c, d, e, f], as canvas setTransform takes it. */
type Matrix = [number, number, number, number, number, number]

const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
]

// a quarter circle as one cubic bezier
const KAPPA = 0.5523

export class Pen {
  private m: Matrix = [1, 0, 0, 1, 0, 0]
  private readonly stack: Matrix[] = []

  constructor(private readonly ctx: CanvasRenderingContext2D) {}

  /** Starts a particle: at (x, y), turned by `angle`, squashed by `sx` across and `sy` along. */
  place(x: number, y: number, angle = 0, sx = 1, sy = 1): this {
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    this.m = [c * sx, s * sx, -s * sy, c * sy, x, y]
    this.stack.length = 0
    return this
  }

  save(): void {
    this.stack.push(this.m)
  }

  restore(): void {
    this.m = this.stack.pop() ?? this.m
  }

  rotate(angle: number): void {
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    this.m = multiply(this.m, [c, s, -s, c, 0, 0])
  }

  translate(x: number, y: number): void {
    this.m = multiply(this.m, [1, 0, 0, 1, x, y])
  }

  scale(sx: number, sy: number): void {
    this.m = multiply(this.m, [sx, 0, 0, sy, 0, 0])
  }

  private px(x: number, y: number): number {
    return this.m[0] * x + this.m[2] * y + this.m[4]
  }

  private py(x: number, y: number): number {
    return this.m[1] * x + this.m[3] * y + this.m[5]
  }

  moveTo(x: number, y: number): void {
    this.ctx.moveTo(this.px(x, y), this.py(x, y))
  }

  lineTo(x: number, y: number): void {
    this.ctx.lineTo(this.px(x, y), this.py(x, y))
  }

  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void {
    this.ctx.quadraticCurveTo(this.px(cx, cy), this.py(cx, cy), this.px(x, y), this.py(x, y))
  }

  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void {
    this.ctx.bezierCurveTo(this.px(c1x, c1y), this.py(c1x, c1y), this.px(c2x, c2y), this.py(c2x, c2y), this.px(x, y), this.py(x, y))
  }

  closePath(): void {
    this.ctx.closePath()
  }

  /** An ellipse (rx across, ry along) round (cx, cy), as four beziers: it squashes and turns with the particle. */
  ellipse(cx: number, cy: number, rx: number, ry: number): void {
    const kx = rx * KAPPA
    const ky = ry * KAPPA
    this.moveTo(cx + rx, cy)
    this.bezierCurveTo(cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry)
    this.bezierCurveTo(cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy)
    this.bezierCurveTo(cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry)
    this.bezierCurveTo(cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy)
    this.closePath()
  }

  circle(cx: number, cy: number, r: number): void {
    this.ellipse(cx, cy, r, r)
  }
}

/**
 * How many opacity steps a group's alpha is rounded to: few enough to keep the calls down, enough that a fading
 * ripple or a flickering halo moves smoothly rather than in visible jumps.
 */
export const ALPHA_STEPS = 8

/** One kind of mark every particle may make: its colour, opacity, fill or stroke, and its traced shape. */
export interface Layer<P> {
  colour: (p: P) => string
  /** 0..1; 0 or less leaves the particle out of this layer. */
  alpha: (p: P) => number
  shape: (pen: Pen, p: P) => void
  stroke?: number
}

/** The alpha rounded up to one of ALPHA_STEPS levels (a faint mark never vanishes). */
export const alphaStep = (a: number): number => Math.ceil(Math.min(1, a) * ALPHA_STEPS) / ALPHA_STEPS

/**
 * Draws `layers` for every particle of `list`, in layer order: per layer, one path per colour and opacity step, filled
 * (or stroked) once. Leaves globalAlpha at 1.
 */
export function drawGroups<P>(ctx: CanvasRenderingContext2D, pen: Pen, list: readonly P[], layers: readonly Layer<P>[]): void {
  for (const layer of layers) {
    const groups = new Map<string, { colour: string; alpha: number; items: P[] }>()
    for (const p of list) {
      const a = layer.alpha(p)
      if (a <= 0) continue
      const colour = layer.colour(p)
      const alpha = alphaStep(a)
      const key = `${colour}|${alpha}`
      const group = groups.get(key)
      if (group) group.items.push(p)
      else groups.set(key, { colour, alpha, items: [p] })
    }
    for (const { colour, alpha, items } of groups.values()) {
      ctx.globalAlpha = alpha
      ctx.beginPath()
      for (const p of items) layer.shape(pen, p)
      if (layer.stroke) {
        ctx.strokeStyle = colour
        ctx.lineWidth = layer.stroke
        ctx.stroke()
      } else {
        ctx.fillStyle = colour
        ctx.fill()
      }
    }
  }
  ctx.globalAlpha = 1
}
