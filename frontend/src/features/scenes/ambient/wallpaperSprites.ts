/**
 * Canvas painters the live wallpapers add to the particle kinds (features/scenes/wallpapers): curled rose petals as on
 * the landing page, sakura petals, florets, marigold petals, jasmine with fireflies, maple leaves, bubbles, glowing
 * motes, a lotus pond's ripples and petals, and sky lanterns. Same contract as sprites.ts: made for a size and a count,
 * then stepped per frame. Every kind draws BATCHED (pathPen.ts): its particles are traced into one path per colour and
 * opacity step and filled once, so a frame costs a fixed handful of canvas calls however many particles there are.
 */
import { windAt } from '../../worlds/ambient/draw'
import { drawGroups, Pen, type Layer } from './pathPen'
import type { ScenePainterFactory, SceneTune } from './types'

const TAU = Math.PI * 2
const rand = (min: number, max: number) => min + Math.random() * (max - min)

interface Faller {
  x: number
  y: number
  size: number
  angle: number
  spin: number
  speed: number
  phase: number
  sway: number
  alpha: number
  tone: number
}

/** A falling (dir 1) or rising (dir -1) particle anywhere on screen, or just past the edge it enters from. */
function faller(w: number, h: number, anywhere: boolean, dir: 1 | -1, size: [number, number], speed: [number, number], tones = 2): Faller {
  return {
    x: rand(0, w),
    y: anywhere ? rand(0, h) : dir === 1 ? rand(-40, -10) : rand(h + 10, h + 40),
    size: rand(...size),
    angle: rand(0, TAU),
    spin: rand(-1.3, 1.3),
    speed: rand(...speed),
    phase: rand(0, TAU),
    sway: rand(10, 34),
    alpha: rand(0.45, 0.9),
    tone: Math.floor(Math.random() * tones),
  }
}

/** Steps `p` by its fall or rise, its sway and the wind; wraps sideways. True once it has left the screen. */
function step(p: Faller, dt: number, t: number, push: number, w: number, h: number, dir: 1 | -1): boolean {
  p.y += dir * p.speed * dt
  p.x += (Math.sin(t * 0.8 + p.phase) * p.sway + push) * dt
  p.angle += p.spin * dt * (push ? 1 + Math.abs(push) / 50 : 1)
  if (p.x > w + 30) p.x = -30
  else if (p.x < -30) p.x = w + 30
  return dir === 1 ? p.y > h + 30 : p.y < -40
}

/** The tumble of a flat petal turning in the air: its width squashes and recovers (0.3..1). */
const tumble = (p: Faller) => 0.3 + Math.abs(Math.cos(p.angle * 1.3 + p.phase)) * 0.7

/**
 * A shower of `count` particles moving one way (falling or rising), drawn as `layers`. `extra` draws first each frame
 * (ripples, fireflies) with the same pen.
 */
function shower(
  w: number,
  h: number,
  count: number,
  tune: SceneTune,
  dir: 1 | -1,
  size: [number, number],
  speed: [number, number],
  layers: readonly Layer<Faller>[],
  tones = 2,
) {
  const make = (anywhere: boolean) => faller(w, h, anywhere, dir, size, speed, tones)
  const list = Array.from({ length: count }, () => make(true))
  return {
    list,
    frame(ctx: CanvasRenderingContext2D, dt: number, t: number) {
      const push = windAt(tune, t)
      for (const p of list) if (step(p, dt, t, push, w, h, dir)) Object.assign(p, make(false))
      drawGroups(ctx, new Pen(ctx), list, layers)
    },
  }
}

const byTone = (colours: readonly string[]) => (p: Faller) => colours[p.tone % colours.length]!
const ownAlpha = (p: Faller) => p.alpha

/** The landing page's curled petal: one bezier outline, squashed by `flip` to fake its tumble. */
function curledPetal(pen: Pen, s: number, flip: number) {
  pen.moveTo(0, -s)
  pen.bezierCurveTo(s * 0.9 * flip, -s * 0.6, s * 0.8 * flip, s * 0.5, 0, s)
  pen.bezierCurveTo(-s * 0.7 * flip, s * 0.4, -s * 0.9 * flip, -s * 0.6, 0, -s)
  pen.closePath()
}

/** Rose petals as they fall on the landing page: curled, tumbling, in two tones. */
export const curledPetals: ScenePainterFactory = (w, h, count, { accent, accent2 }, tune) =>
  shower(w, h, count, tune, 1, [6, 13], [18, 42], [
    { colour: byTone([accent, accent2]), alpha: ownAlpha, shape: (pen, p) => curledPetal(pen.place(p.x, p.y, p.angle), p.size, tumble(p)) },
  ])

/** A cherry-blossom petal: rounded, with the notch at its tip. */
function sakuraPetal(pen: Pen, s: number) {
  pen.moveTo(0, s)
  pen.bezierCurveTo(-s * 0.95, s * 0.35, -s * 0.75, -s * 0.8, -s * 0.2, -s * 0.9)
  pen.lineTo(0, -s * 0.62)
  pen.lineTo(s * 0.2, -s * 0.9)
  pen.bezierCurveTo(s * 0.75, -s * 0.8, s * 0.95, s * 0.35, 0, s)
  pen.closePath()
}

/** About one particle in nine is a whole blossom rather than a single petal. */
const isBlossom = (p: Faller) => p.phase < 0.7

/** Sakura: notched petals tumbling on the wind, and now and then a whole five-petal blossom with its golden eye. */
export const sakura: ScenePainterFactory = (w, h, count, { accent, accent2, glow }, tune) =>
  shower(w, h, count, tune, 1, [4, 9], [16, 36], [
    {
      colour: byTone([accent, accent2]),
      alpha: ownAlpha,
      shape: (pen, p) => {
        pen.place(p.x, p.y, p.angle)
        if (!isBlossom(p)) {
          pen.scale(tumble(p), 1)
          sakuraPetal(pen, p.size)
          return
        }
        for (let i = 0; i < 5; i++) {
          pen.rotate(TAU / 5)
          pen.save()
          pen.translate(0, -p.size * 0.62)
          sakuraPetal(pen, p.size * 0.6)
          pen.restore()
        }
      },
    },
    { colour: () => glow, alpha: (p) => (isBlossom(p) ? p.alpha : 0), shape: (pen, p) => pen.place(p.x, p.y).circle(0, 0, p.size * 0.22) },
  ])

/** Tiny four-petal florets (lavender, lilac), drifting down; one batched path per tone. */
export const florets: ScenePainterFactory = (w, h, count, { accent, accent2 }, tune) => {
  const make = (anywhere: boolean) => faller(w, h, anywhere, 1, [2.2, 4.6], [14, 30])
  const list = Array.from({ length: count }, () => make(true))
  return {
    frame(ctx, dt, t) {
      const push = windAt(tune, t)
      for (const p of list) if (step(p, dt, t, push, w, h, 1)) Object.assign(p, make(false))
      ctx.globalAlpha = 0.8
      for (const [tone, colour] of [accent, accent2].entries()) {
        ctx.fillStyle = colour
        ctx.beginPath()
        for (const p of list) {
          if (p.tone !== tone) continue
          const r = p.size * 0.48
          for (let i = 0; i < 4; i++) {
            const a = p.angle + (i * TAU) / 4
            const x = p.x + Math.cos(a) * r
            const y = p.y + Math.sin(a) * r
            ctx.moveTo(x + r, y)
            ctx.arc(x, y, r, 0, TAU)
          }
        }
        ctx.fill()
      }
      ctx.globalAlpha = 1
    },
  }
}

/** A marigold petal: a narrow base fanning out to a ruffled, three-scalloped edge. */
function marigoldPetal(pen: Pen, s: number) {
  pen.moveTo(0, s * 0.85)
  pen.lineTo(-s * 0.62, -s * 0.25)
  pen.quadraticCurveTo(-s * 0.55, -s * 0.9, -s * 0.2, -s * 0.58)
  pen.quadraticCurveTo(0, -s * 1.05, s * 0.2, -s * 0.58)
  pen.quadraticCurveTo(s * 0.55, -s * 0.9, s * 0.62, -s * 0.25)
  pen.closePath()
}

/** Marigold petals, orange and gold, tumbling down like a shower at a wedding. */
export const marigold: ScenePainterFactory = (w, h, count, { accent, accent2 }, tune) =>
  shower(w, h, count, tune, 1, [4, 8], [20, 44], [
    { colour: byTone([accent, accent2]), alpha: ownAlpha, shape: (pen, p) => marigoldPetal(pen.place(p.x, p.y, p.angle, tumble(p)), p.size) },
  ])

/** A jasmine flower: five narrow pointed petals around the centre. */
function jasmineFlower(pen: Pen, s: number) {
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5
    const c = Math.cos(a)
    const n = Math.sin(a)
    // a petal along direction a: base at the centre, tip at s, widest at 0.45 s
    pen.moveTo(0, 0)
    pen.quadraticCurveTo(c * s * 0.45 - n * s * 0.32, n * s * 0.45 + c * s * 0.32, c * s, n * s)
    pen.quadraticCurveTo(c * s * 0.45 + n * s * 0.32, n * s * 0.45 - c * s * 0.32, 0, 0)
  }
}

interface Fly {
  x: number
  y: number
  dir: number
  speed: number
  phase: number
}

/** Jasmine night: small white flowers falling slowly, and fireflies wandering and pulsing among them. */
export const jasmine: ScenePainterFactory = (w, h, count, { accent, accent2, glow }, tune) => {
  const flowerAt = (pen: Pen, p: Faller) => jasmineFlower(pen.place(p.x, p.y, p.angle * 1.3), p.size)
  const flowers = shower(w, h, Math.round(count * 0.65), tune, 1, [3.5, 6.5], [10, 24], [
    { colour: () => accent, alpha: ownAlpha, shape: flowerAt },
    { colour: () => accent2, alpha: (p) => p.alpha * 0.6, shape: flowerAt, stroke: 0.6 },
    { colour: () => accent2, alpha: (p) => p.alpha * 0.6, shape: (pen, p) => pen.place(p.x, p.y).circle(0, 0, p.size * 0.16) },
  ])
  const flies: Fly[] = Array.from({ length: Math.max(6, Math.round(count * 0.35)) }, () => ({
    x: rand(0, w),
    y: rand(h * 0.25, h),
    dir: rand(0, TAU),
    speed: rand(8, 22),
    phase: rand(0, TAU),
  }))
  let time = 0
  const pulse = (f: Fly) => 0.25 + 0.75 * Math.max(0, Math.sin(time * 1.4 + f.phase))
  const flyLayers: Layer<Fly>[] = [
    { colour: () => accent2, alpha: (f) => pulse(f) * 0.22, shape: (pen, f) => pen.place(f.x, f.y).circle(0, 0, 9) },
    { colour: () => glow, alpha: pulse, shape: (pen, f) => pen.place(f.x, f.y).circle(0, 0, 1.8) },
  ]
  return {
    frame(ctx, dt, t) {
      time = t
      for (const f of flies) {
        f.dir += rand(-1, 1) * dt * 1.5
        f.x = (f.x + Math.cos(f.dir) * f.speed * dt + w) % w
        f.y = Math.min(h, Math.max(h * 0.15, f.y + Math.sin(f.dir) * f.speed * dt))
      }
      drawGroups(ctx, new Pen(ctx), flies, flyLayers)
      flowers.frame(ctx, dt, t)
    },
  }
}

// One half of a maple leaf in a unit box (stem at the bottom, tip at 0,-1); the other half is its mirror.
const MAPLE_HALF: readonly (readonly [number, number])[] = [
  [-0.1, 0.5],
  [-0.42, 0.56],
  [-0.36, 0.38],
  [-0.86, 0.12],
  [-0.68, 0.02],
  [-0.84, -0.3],
  [-0.5, -0.2],
  [-0.46, -0.42],
  [-0.22, -0.26],
  [-0.18, -0.62],
  [-0.08, -0.52],
]

/** A maple leaf with its stalk (a thin sliver, so the whole leaf is one fill). */
function mapleLeaf(pen: Pen, s: number) {
  pen.moveTo(0, s * 0.62)
  for (const [x, y] of MAPLE_HALF) pen.lineTo(x * s, y * s)
  pen.lineTo(0, -s)
  for (let i = MAPLE_HALF.length - 1; i >= 0; i--) pen.lineTo(-MAPLE_HALF[i]![0] * s, MAPLE_HALF[i]![1] * s)
  pen.closePath()
  pen.moveTo(-0.05 * s, 0.6 * s)
  pen.lineTo(0.05 * s, 0.6 * s)
  pen.lineTo(0.02 * s, s)
  pen.lineTo(-0.02 * s, s)
  pen.closePath()
}

/** Maple leaves turning as they fall, in three autumn tones; they flip over as they tumble. */
export const maple: ScenePainterFactory = (w, h, count, { accent, accent2, glow }, tune) =>
  shower(
    w,
    h,
    count,
    tune,
    1,
    [6, 12],
    [22, 46],
    [
      {
        colour: byTone([accent, accent2, glow]),
        alpha: ownAlpha,
        shape: (pen, p) => mapleLeaf(pen.place(p.x, p.y, p.angle, 1, Math.max(0.25, Math.abs(Math.cos(p.angle * 1.1 + p.phase)))), p.size),
      },
    ],
    3,
  )

/** Bubbles rising and wobbling: thin rings in one stroked path, a glint on each in one filled path. */
export const bubbles: ScenePainterFactory = (w, h, count, { accent, glow }, tune) => {
  const make = (anywhere: boolean) => faller(w, h, anywhere, -1, [2, 9], [14, 34])
  const list = Array.from({ length: count }, () => make(true))
  return {
    frame(ctx, dt, t) {
      const push = windAt(tune, t) * 0.4
      for (const p of list) if (step(p, dt, t, push, w, h, -1)) Object.assign(p, make(false))
      ctx.strokeStyle = accent
      ctx.lineWidth = 1
      ctx.globalAlpha = 0.55
      ctx.beginPath()
      for (const p of list) {
        ctx.moveTo(p.x + p.size, p.y)
        ctx.arc(p.x, p.y, p.size, 0, TAU)
      }
      ctx.stroke()
      ctx.fillStyle = glow
      ctx.globalAlpha = 0.8
      ctx.beginPath()
      for (const p of list) {
        const r = Math.max(0.6, p.size * 0.22)
        const x = p.x - p.size * 0.38
        const y = p.y - p.size * 0.38
        ctx.moveTo(x + r, y)
        ctx.arc(x, y, r, 0, TAU)
      }
      ctx.fill()
      ctx.globalAlpha = 1
    },
  }
}

/** Glowing motes (pollen in the sun, dust in moonlight): a soft halo round a bright core, drifting up and breathing. */
export const motes: ScenePainterFactory = (w, h, count, { accent, accent2 }, tune) => {
  let time = 0
  const breath = (p: Faller) => p.alpha * (0.55 + 0.45 * Math.sin(time * 1.2 + p.phase))
  const colour = byTone([accent, accent2])
  const flock = shower(w, h, count, { ...tune, wind: (tune.wind ?? 0) * 0.5 }, -1, [1.6, 4.2], [4, 12], [
    // no wide halo: on a software canvas every covered pixel costs, and wide soft discs overlap a lot
    { colour, alpha: (p) => breath(p) * 0.3, shape: (pen, p) => pen.place(p.x, p.y).circle(0, 0, p.size * 1.8) },
    { colour, alpha: breath, shape: (pen, p) => pen.place(p.x, p.y).circle(0, 0, p.size * 0.7) },
  ])
  return {
    frame(ctx, dt, t) {
      time = t
      flock.frame(ctx, dt, t)
    },
  }
}

/** A sky lantern's paper body: a domed top tapering to its open, lit mouth. */
function skyLantern(pen: Pen, s: number) {
  pen.moveTo(-s * 0.55, -s * 0.75)
  pen.quadraticCurveTo(0, -s * 1.2, s * 0.55, -s * 0.75)
  pen.lineTo(s * 0.4, s * 0.7)
  pen.quadraticCurveTo(0, s * 0.84, -s * 0.4, s * 0.7)
  pen.closePath()
}

/** Sky lanterns floating up: a warm halo, a paper body lit from within (brightest at its mouth), each flickering. */
export const skyLanterns: ScenePainterFactory = (w, h, count, { accent, accent2, glow }, tune) => {
  let time = 0
  const flicker = (p: Faller) => 0.8 + 0.2 * Math.sin(time * 4 + p.phase * 5)
  // smaller and fainter as they rise away
  const fade = (p: Faller) => 0.45 + 0.55 * Math.min(1, Math.max(0, p.y / h))
  const at = (pen: Pen, p: Faller, dy = 0) => pen.place(p.x, p.y + dy)
  const flight = shower(w, h, count, { ...tune, wind: (tune.wind ?? 0) * 0.6 }, -1, [7, 13], [9, 20], [
    { colour: () => accent, alpha: (p) => 0.3 * flicker(p) * fade(p), shape: (pen, p) => at(pen, p).circle(0, 0, p.size * 1.9) },
    { colour: () => accent2, alpha: (p) => 0.92 * fade(p), shape: (pen, p) => skyLantern(at(pen, p), p.size) },
    { colour: () => accent, alpha: (p) => 0.6 * flicker(p) * fade(p), shape: (pen, p) => skyLantern(at(pen, p, p.size * 0.25), p.size * 0.7) },
    { colour: () => glow, alpha: (p) => flicker(p) * fade(p), shape: (pen, p) => at(pen, p).ellipse(0, p.size * 0.72, p.size * 0.3, p.size * 0.1) },
  ])
  return {
    frame(ctx, dt, t) {
      time = t
      flight.frame(ctx, dt, t)
    },
  }
}

interface Ripple {
  x: number
  y: number
  age: number
  life: number
  reach: number
}

const ripple = (w: number, h: number, age = 0): Ripple => ({ x: rand(0, w), y: rand(h * 0.1, h), age, life: rand(3, 5.5), reach: rand(22, 54) })

/** A lotus petal: an almond with a pointed tip. */
function lotusPetal(pen: Pen, s: number) {
  pen.moveTo(0, -s)
  pen.quadraticCurveTo(s * 0.62, 0, 0, s)
  pen.quadraticCurveTo(-s * 0.62, 0, 0, -s)
  pen.closePath()
}

/** A lotus pond: rings spreading on the water and fading, and pink petals (with a few green flecks) drifting down. */
export const lotus: ScenePainterFactory = (w, h, count, { accent, accent2 }, tune) => {
  const rings = Array.from({ length: Math.min(9, Math.round(count * 0.3)) }, () => ripple(w, h, rand(0, 4)))
  // the engine's first dt can be a hair below zero (rAF time before the start stamp): never a negative radius
  const reach = (r: Ripple) => Math.max(0, r.age / r.life)
  const ringLayers: Layer<Ripple>[] = [
    {
      colour: () => accent2,
      alpha: (r) => 0.5 * (1 - reach(r)),
      stroke: 1,
      shape: (pen, r) => {
        const k = reach(r)
        pen.place(r.x, r.y).ellipse(0, 0, r.reach * k, r.reach * k * 0.34)
        if (k > 0.25) pen.ellipse(0, 0, r.reach * (k - 0.25), r.reach * (k - 0.25) * 0.34)
      },
    },
  ]
  const petals = shower(w, h, Math.round(count * 0.7), tune, 1, [5, 10], [12, 26], [
    {
      colour: byTone([accent, accent2]),
      // the second tone is a green leaf fleck, kept faint
      alpha: (p) => (p.tone ? p.alpha * 0.45 : p.alpha),
      shape: (pen, p) => lotusPetal(pen.place(p.x, p.y, p.angle, tumble(p)), p.size),
    },
  ])
  return {
    frame(ctx, dt, t) {
      for (const r of rings) {
        r.age += dt
        if (r.age > r.life) Object.assign(r, ripple(w, h))
      }
      drawGroups(ctx, new Pen(ctx), rings, ringLayers)
      petals.frame(ctx, dt, t)
    },
  }
}
