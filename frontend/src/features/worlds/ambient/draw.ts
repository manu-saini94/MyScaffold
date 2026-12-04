/**
 * Canvas 2D painters for the ambient layers. A painter is created for a canvas size and a particle count, then
 * stepped once per frame (dt in seconds, t = seconds since start). Canvas cannot read var(), so colours come in as
 * resolved strings (the layer's --journey-accent / --journey-accent-2).
 */

export interface Colours {
  accent: string
  accent2: string
}

export interface Painter {
  frame(ctx: CanvasRenderingContext2D, dt: number, t: number): void
}

/**
 * Optional knobs the Our World themes pass (features/scenes/ambient); the Phase 1 journey passes none, and without
 * them every painter draws exactly as before. `wind` is a sideways drift (-1..1), `gusts` makes it come in bursts,
 * `glowPulse` widens the firefly halos on each pulse, `skyBlend` is the stars' share of the merged sky (0..1).
 */
export interface Tune {
  wind?: number
  gusts?: boolean
  glowPulse?: boolean
  skyBlend?: number
}

export type PainterFactory = (w: number, h: number, count: number, colours: Colours, tune?: Tune) => Painter

const rand = (min: number, max: number) => min + Math.random() * (max - min)
const TAU = Math.PI * 2

interface Star {
  x: number
  y: number
  r: number
  phase: number
  speed: number
}

const star = (x: number, y: number, r = rand(0.5, 1.8)): Star => ({ x, y, r, phase: rand(0, TAU), speed: rand(0.6, 1.8) })

/** A small fixed constellation: a few bright stars close together, joined in order (the "tech" node-link motif). */
function constellation(w: number, h: number): Star[] {
  const cx = rand(w * 0.1, w * 0.9)
  const cy = rand(h * 0.08, h * 0.45)
  const reach = Math.min(110, w * 0.12)
  return Array.from({ length: 5 }, () => star(cx + rand(-reach, reach), cy + rand(-reach * 0.6, reach * 0.6), rand(1.3, 2)))
}

/** Twinkling stars drifting slowly left, and two still constellations joined by faint lines. */
export const stars: PainterFactory = (w, h, count, { accent, accent2 }) => {
  const list: Star[] = Array.from({ length: count }, () => star(rand(0, w), rand(0, h * 0.85)))
  const figures = count > 0 ? [constellation(w, h), constellation(w, h)] : []
  return {
    frame(ctx, dt, t) {
      ctx.globalAlpha = 0.28
      ctx.strokeStyle = accent2
      ctx.lineWidth = 0.7
      for (const figure of figures) {
        ctx.beginPath()
        figure.forEach((s, i) => (i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y)))
        ctx.stroke()
      }
      ctx.fillStyle = accent
      for (const s of figures.flat()) {
        ctx.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(t * s.speed * 0.5 + s.phase))
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, TAU)
        ctx.fill()
      }
      for (const s of list) {
        s.x -= dt * 4 * s.r
        if (s.x < -2) s.x = w + 2
        ctx.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(t * s.speed + s.phase))
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, TAU)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    },
  }
}

interface Petal {
  x: number
  y: number
  size: number
  spin: number
  angle: number
  fall: number
  sway: number
  tint: boolean
}

const newPetal = (w: number, h: number, anywhere: boolean): Petal => ({
  x: rand(0, w),
  y: anywhere ? rand(0, h) : rand(-40, -10),
  size: rand(5, 11),
  spin: rand(-1.2, 1.2),
  angle: rand(0, TAU),
  fall: rand(18, 42),
  sway: rand(0, TAU),
  tint: Math.random() < 0.35,
})

/** The wind's push at `t` in px/s: steady, or in bursts with gusts. */
export function windAt(tune: Tune | undefined, t: number): number {
  const wind = tune?.wind ?? 0
  if (!wind) return 0
  const gust = tune?.gusts ? 1 + 2.5 * Math.max(0, Math.sin(t * 0.35)) ** 3 : 1
  return wind * 60 * gust
}

/** Petals falling and turning on a gentle sway (and drifting with the wind, wrapping at the sides, when tuned). */
export const petals: PainterFactory = (w, h, count, { accent, accent2 }, tune) => {
  const list = Array.from({ length: count }, () => newPetal(w, h, true))
  return {
    frame(ctx, dt, t) {
      const push = windAt(tune, t)
      for (const p of list) {
        p.y += p.fall * dt
        p.x += (Math.sin(t * 0.8 + p.sway) * 14 + push) * dt
        p.angle += p.spin * dt * (push ? 1 + Math.abs(push) / 40 : 1)
        if (push && p.x > w + 20) p.x = -20
        else if (push && p.x < -20) p.x = w + 20
        if (p.y > h + 20) Object.assign(p, newPetal(w, h, false))
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.angle)
        ctx.globalAlpha = 0.75
        ctx.fillStyle = p.tint ? accent2 : accent
        ctx.beginPath()
        ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, TAU)
        ctx.fill()
        ctx.restore()
      }
    },
  }
}

interface Fly {
  x: number
  y: number
  dir: number
  speed: number
  phase: number
}

/** Fireflies wandering and pulsing: a soft halo plus a bright core each. */
export const fireflies: PainterFactory = (w, h, count, { accent, accent2 }, tune) => {
  const halo = tune?.glowPulse ? (glow: number) => 9 * (0.7 + 0.8 * glow) : () => 9
  const list: Fly[] = Array.from({ length: Math.max(6, Math.round(count * 0.5)) }, () => ({
    x: rand(0, w),
    y: rand(h * 0.25, h),
    dir: rand(0, TAU),
    speed: rand(8, 22),
    phase: rand(0, TAU),
  }))
  return {
    frame(ctx, dt, t) {
      for (const f of list) {
        f.dir += rand(-1, 1) * dt * 1.5
        f.x = (f.x + Math.cos(f.dir) * f.speed * dt + w) % w
        f.y = Math.min(h, Math.max(h * 0.15, f.y + Math.sin(f.dir) * f.speed * dt))
        const glow = 0.25 + 0.75 * Math.max(0, Math.sin(t * 1.4 + f.phase))
        ctx.globalAlpha = glow * 0.22
        ctx.fillStyle = accent2
        ctx.beginPath()
        ctx.arc(f.x, f.y, halo(glow), 0, TAU)
        ctx.fill()
        ctx.globalAlpha = glow
        ctx.fillStyle = accent
        ctx.beginPath()
        ctx.arc(f.x, f.y, 1.8, 0, TAU)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    },
  }
}

/** Our World: his stars and her petals in one sky, each at a little more than half density. */
export const merged: PainterFactory = (w, h, count, colours, tune) => {
  const share = tune?.skyBlend ?? 0.6
  const sky = stars(w, h, Math.round(count * share), colours)
  const fall = petals(w, h, Math.round(count * (1 - share)), { accent: colours.accent2, accent2: colours.accent }, tune)
  return {
    frame(ctx, dt, t) {
      sky.frame(ctx, dt, t)
      fall.frame(ctx, dt, t)
    },
  }
}

/** How many particles for a canvas: by area, fewer on small screens, within [min, max]. */
export function densityFor(w: number, h: number, perPx: number, min: number, max: number): number {
  const small = w < 640 ? 0.6 : 1
  return Math.round(Math.min(max, Math.max(min, ((w * h) / perPx) * small)))
}
