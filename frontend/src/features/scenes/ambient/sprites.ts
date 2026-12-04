/**
 * Canvas painters for the particle kinds the Phase 1 painters do not cover (worlds/ambient/draw.ts holds stars,
 * petals, fireflies and the merged sky). Same contract: made for a size and a count, then stepped per frame. Batched
 * paths where the kind allows, pre-rendered sprites for soft discs, no per-frame gradients or filters.
 */
import { windAt } from '../../worlds/ambient/draw'
import { flagParam, numParam, type SceneColours, type ScenePainterFactory, type SceneTune } from './types'

const TAU = Math.PI * 2
const rand = (min: number, max: number) => min + Math.random() * (max - min)

/** A soft disc of `colour` (alpha falls off to the edge), drawn once; null where canvas is unavailable. */
export function discSprite(colour: string, size = 64): HTMLCanvasElement | null {
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = size
  const g = sprite.getContext('2d')
  if (!g) return null
  const r = size / 2
  g.fillStyle = colour
  g.fillRect(0, 0, size, size)
  const mask = g.createRadialGradient(r, r, 0, r, r, r)
  mask.addColorStop(0, 'rgba(0,0,0,1)')
  mask.addColorStop(0.45, 'rgba(0,0,0,0.55)')
  mask.addColorStop(1, 'rgba(0,0,0,0)')
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = mask
  g.fillRect(0, 0, size, size)
  return sprite
}

interface Drifter {
  x: number
  y: number
  size: number
  angle: number
  spin: number
  speed: number
  phase: number
  tint: boolean
  depth: number
}

/** A particle anywhere on screen (`anywhere`) or just past the edge it enters from (`fromTop` or the bottom). */
function drifter(w: number, h: number, anywhere: boolean, fromTop: boolean, size: [number, number], speed: [number, number]): Drifter {
  return {
    x: rand(0, w),
    y: anywhere ? rand(0, h) : fromTop ? rand(-40, -10) : rand(h + 10, h + 40),
    size: rand(...size),
    angle: rand(0, TAU),
    spin: rand(-1.2, 1.2),
    speed: rand(...speed),
    phase: rand(0, TAU),
    tint: Math.random() < 0.35,
    depth: 0,
  }
}

/** Moves `p` by its fall (positive) or rise (negative), a sway and the wind; wraps sideways. True once it left. */
function drift(p: Drifter, dt: number, t: number, push: number, w: number, h: number, dir: 1 | -1, sway = 14): boolean {
  p.y += dir * p.speed * dt
  p.x += (Math.sin(t * 0.8 + p.phase) * sway + push) * dt
  p.angle += p.spin * dt
  if (p.x > w + 30) p.x = -30
  else if (p.x < -30) p.x = w + 30
  return dir === 1 ? p.y > h + 30 : p.y < -40
}

function blossom(ctx: CanvasRenderingContext2D, s: number) {
  for (let i = 0; i < 5; i++) {
    ctx.rotate(TAU / 5)
    ctx.beginPath()
    ctx.ellipse(0, -s * 0.55, s * 0.32, s * 0.55, 0, 0, TAU)
    ctx.fill()
  }
}

/** Cherry blossoms: five-petal flowers turning as they fall on the wind. */
export const blossoms: ScenePainterFactory = (w, h, count, { accent, accent2 }, tune) => {
  const make = (anywhere: boolean) => drifter(w, h, anywhere, true, [5, 10], [16, 34])
  const list = Array.from({ length: count }, () => make(true))
  return {
    frame(ctx, dt, t) {
      const push = windAt(tune, t)
      for (const p of list) {
        if (drift(p, dt, t, push, w, h, 1)) Object.assign(p, make(false))
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.angle)
        ctx.globalAlpha = 0.8
        ctx.fillStyle = p.tint ? accent2 : accent
        blossom(ctx, p.size)
        ctx.restore()
      }
    },
  }
}

/** Snow in up to three depth layers (`depthLayers`): far flakes are smaller, slower and fainter. */
export const snow: ScenePainterFactory = (w, h, count, { accent }, tune) => {
  const layers = Math.round(numParam(tune.params, 'depthLayers', 1, 1, 3))
  const make = (anywhere: boolean, depth = Math.floor(Math.random() * layers)) => {
    const p = drifter(w, h, anywhere, true, [1.2, 3.2], [22, 48])
    p.depth = depth
    const scale = 1 - depth * 0.3
    p.size *= scale
    p.speed *= scale
    return p
  }
  const list = Array.from({ length: count }, () => make(true))
  return {
    frame(ctx, dt, t) {
      const push = windAt(tune, t)
      ctx.fillStyle = accent
      for (let d = 0; d < layers; d++) {
        ctx.globalAlpha = 0.9 - d * 0.25
        ctx.beginPath()
        for (const p of list) {
          if (p.depth !== d) continue
          if (drift(p, dt, t, push * (1 - d * 0.3), w, h, 1, 10)) Object.assign(p, make(false, d))
          ctx.moveTo(p.x + p.size, p.y)
          ctx.arc(p.x, p.y, p.size, 0, TAU)
        }
        ctx.fill()
      }
      ctx.globalAlpha = 1
    },
  }
}

interface Streak {
  x: number
  y: number
  len: number
  speed: number
}

const streak = (w: number, h: number, anywhere: boolean): Streak => ({
  x: rand(-0.2 * w, 1.2 * w),
  y: anywhere ? rand(0, h) : rand(-80, -20),
  len: rand(10, 22),
  speed: rand(520, 820),
})

/** Rain: thin streaks slanted by the wind, all stroked as one path. */
export const rain: ScenePainterFactory = (w, h, count, { accent }, tune) => {
  const list = Array.from({ length: count }, () => streak(w, h, true))
  const slant = (tune.wind ?? 0) * 0.45
  return {
    frame(ctx, dt) {
      ctx.strokeStyle = accent
      ctx.globalAlpha = 0.35
      ctx.lineWidth = 1
      ctx.beginPath()
      for (const s of list) {
        s.y += s.speed * dt
        s.x += s.speed * slant * dt
        if (s.y > h + 30) Object.assign(s, streak(w, h, false))
        ctx.moveTo(s.x, s.y)
        ctx.lineTo(s.x - s.len * slant, s.y - s.len)
      }
      ctx.stroke()
      ctx.globalAlpha = 1
    },
  }
}

/** Projector flicker: the frame's brightness jumps a little a dozen times a second (`flicker` 0..1). */
function flickerer(amount: number) {
  let level = 1
  let next = 0
  return (t: number) => {
    if (amount > 0 && t >= next) {
      level = 1 - amount * Math.random() * 0.6
      next = t + 0.08
    }
    return level
  }
}

/** Dust specks wandering in the projector beam, the frame flickering, and (`scratches`) brief vertical scratches. */
export const dust: ScenePainterFactory = (w, h, count, { accent, glow }, tune) => {
  const list = Array.from({ length: count }, () => ({ x: rand(0, w), y: rand(0, h), r: rand(0.5, 1.7), dir: rand(0, TAU) }))
  const flick = flickerer(numParam(tune.params, 'flicker', 0))
  const scratches = flagParam(tune.params, 'scratches')
  const marks: { x: number; until: number }[] = []
  return {
    frame(ctx, dt, t) {
      const level = flick(t)
      ctx.fillStyle = accent
      ctx.globalAlpha = 0.55 * level
      ctx.beginPath()
      for (const p of list) {
        p.dir += rand(-1, 1) * dt * 2
        p.x = (p.x + Math.cos(p.dir) * 6 * dt + w) % w
        p.y = (p.y + (Math.sin(p.dir) * 6 + 3) * dt + h) % h
        ctx.moveTo(p.x + p.r, p.y)
        ctx.arc(p.x, p.y, p.r, 0, TAU)
      }
      ctx.fill()
      if (scratches && Math.random() < dt * 1.6) marks.push({ x: rand(0, w), until: t + rand(0.06, 0.2) })
      ctx.fillStyle = glow
      ctx.globalAlpha = 0.28 * level
      ctx.beginPath()
      for (let i = marks.length - 1; i >= 0; i--) {
        if (marks[i]!.until < t) marks.splice(i, 1)
        else ctx.rect(marks[i]!.x, 0, 0.8, h)
      }
      ctx.fill()
      ctx.globalAlpha = 1
    },
  }
}

/** Sky lanterns and diyas rising slowly: a glowing halo sprite and a small warm body each. */
export const lanterns: ScenePainterFactory = (w, h, count, { accent, accent2 }, tune) => {
  const halo = discSprite(accent)
  const make = (anywhere: boolean) => drifter(w, h, anywhere, false, [7, 15], [10, 22])
  const list = Array.from({ length: count }, () => make(true))
  return {
    frame(ctx, dt, t) {
      const push = windAt(tune, t)
      for (const p of list) {
        if (drift(p, dt, t, push, w, h, -1, 8)) Object.assign(p, make(false))
        const pulse = 0.75 + 0.25 * Math.sin(t * 3 + p.phase)
        if (halo) {
          ctx.globalAlpha = 0.55 * pulse
          const r = p.size * 3
          ctx.drawImage(halo, p.x - r, p.y - r, r * 2, r * 2)
        }
        ctx.globalAlpha = 0.9
        ctx.fillStyle = accent2
        ctx.beginPath()
        ctx.moveTo(p.x - p.size * 0.5, p.y - p.size * 0.7)
        ctx.lineTo(p.x + p.size * 0.5, p.y - p.size * 0.7)
        ctx.lineTo(p.x + p.size * 0.35, p.y + p.size * 0.6)
        ctx.lineTo(p.x - p.size * 0.35, p.y + p.size * 0.6)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    },
  }
}

/** Embers and candle points rising and fading, each flickering by `flicker`. */
export const embers: ScenePainterFactory = (w, h, count, { accent, glow }, tune) => {
  const amount = numParam(tune.params, 'flicker', 0.2)
  const make = (anywhere: boolean) => drifter(w, h, anywhere, false, [0.9, 2.4], [14, 42])
  const list = Array.from({ length: count }, () => make(true))
  return {
    frame(ctx, dt, t) {
      const push = windAt(tune, t)
      for (const p of list) {
        if (drift(p, dt, t, push, w, h, -1, 10)) Object.assign(p, make(false))
        const height = Math.min(1, Math.max(0, p.y / h))
        const flick = 1 - amount * (0.5 + 0.5 * Math.sin(t * 11 + p.phase * 7))
        const a = (0.25 + 0.75 * height) * flick
        ctx.globalAlpha = a * 0.25
        ctx.fillStyle = glow
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size * 4, 0, TAU)
        ctx.fill()
        ctx.globalAlpha = a
        ctx.fillStyle = accent
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, TAU)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    },
  }
}

function curvedHeart(ctx: CanvasRenderingContext2D, s: number) {
  ctx.beginPath()
  ctx.moveTo(0, s * 0.35)
  ctx.bezierCurveTo(-s * 1.1, -s * 0.35, -s * 0.45, -s * 1.05, 0, -s * 0.45)
  ctx.bezierCurveTo(s * 0.45, -s * 1.05, s * 1.1, -s * 0.35, 0, s * 0.35)
  ctx.fill()
}

/** A folded-paper heart: straight edges, the right half in a second shade. */
function origamiHeart(ctx: CanvasRenderingContext2D, s: number, { accent, accent2 }: SceneColours) {
  const half = (side: 1 | -1) => {
    ctx.beginPath()
    ctx.moveTo(0, s * 0.45)
    ctx.lineTo(side * s * 0.85, -s * 0.15)
    ctx.lineTo(side * s * 0.5, -s * 0.7)
    ctx.lineTo(0, -s * 0.35)
    ctx.fill()
  }
  ctx.fillStyle = accent
  half(-1)
  ctx.fillStyle = accent2
  half(1)
}

/** Hearts floating up; with `origami` they are folded paper. */
export const hearts: ScenePainterFactory = (w, h, count, colours, tune) => {
  const folded = flagParam(tune.params, 'origami')
  const make = (anywhere: boolean) => drifter(w, h, anywhere, false, [6, 13], [12, 26])
  const list = Array.from({ length: count }, () => make(true))
  return {
    frame(ctx, dt, t) {
      const push = windAt(tune, t)
      for (const p of list) {
        if (drift(p, dt, t, push, w, h, -1)) Object.assign(p, make(false))
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(Math.sin(t + p.phase) * 0.35)
        ctx.globalAlpha = 0.8
        if (folded) origamiHeart(ctx, p.size, colours)
        else {
          ctx.fillStyle = p.tint ? colours.accent2 : colours.accent
          curvedHeart(ctx, p.size)
        }
        ctx.restore()
      }
    },
  }
}

/** Bokeh: large soft discs (pre-rendered sprites) drifting and breathing. */
export const bokeh: ScenePainterFactory = (w, h, count, { accent, glow }, tune) => {
  const sprites = [discSprite(accent), discSprite(glow)]
  const list = Array.from({ length: count }, () => ({ ...drifter(w, h, true, true, [14, 46], [3, 9]), dir: rand(0, TAU) }))
  return {
    frame(ctx, dt, t) {
      const push = windAt(tune, t) * 0.3
      for (const p of list) {
        p.x = (p.x + (Math.cos(p.dir) * p.speed + push) * dt + w + 100) % (w + 100) - 50
        p.y = (p.y + Math.sin(p.dir) * p.speed * dt + h + 100) % (h + 100) - 50
        const sprite = sprites[p.tint ? 1 : 0]
        if (!sprite) continue
        ctx.globalAlpha = 0.22 + 0.18 * Math.sin(t * 0.6 + p.phase)
        ctx.drawImage(sprite, p.x - p.size, p.y - p.size, p.size * 2, p.size * 2)
      }
      ctx.globalAlpha = 1
    },
  }
}

const TWINKLE_STEPS = 4

/** Still stars that only twinkle (the nebula's `twinkle`), one batched path per brightness step. */
export const twinkles: ScenePainterFactory = (w, h, count, { accent }) => {
  const list = Array.from({ length: count }, () => ({ x: rand(0, w), y: rand(0, h), r: rand(0.4, 1.5), phase: rand(0, TAU), speed: rand(0.5, 1.6) }))
  const steps = Array.from({ length: TWINKLE_STEPS }, () => [] as typeof list)
  return {
    frame(ctx, _dt, t) {
      for (const step of steps) step.length = 0
      for (const s of list) {
        const bright = Math.abs(Math.sin(t * s.speed + s.phase))
        steps[Math.min(TWINKLE_STEPS - 1, Math.floor(bright * TWINKLE_STEPS))]!.push(s)
      }
      ctx.fillStyle = accent
      steps.forEach((step, i) => {
        if (step.length === 0) return
        ctx.globalAlpha = 0.25 + 0.75 * ((i + 0.5) / TWINKLE_STEPS)
        ctx.beginPath()
        for (const s of step) {
          ctx.moveTo(s.x + s.r, s.y)
          ctx.arc(s.x, s.y, s.r, 0, TAU)
        }
        ctx.fill()
      })
      ctx.globalAlpha = 1
    },
  }
}

interface Drop {
  x: number
  y: number
  r: number
  from: number
  slide: number
}

const drop = (w: number, h: number): Drop => ({ x: rand(0, w), y: rand(0, h), r: rand(1, 2.6), from: 0, slide: 0 })

function stepDrop(d: Drop, dt: number, w: number, h: number) {
  if (d.slide === 0) {
    d.r += dt * rand(0, 0.5) // condenses until heavy enough to run
    if (d.r > 3.6) {
      d.slide = rand(50, 110)
      d.from = d.y
    }
    return
  }
  d.y += d.slide * dt
  d.x += Math.sin(d.y * 0.05) * 4 * dt
  if (d.y > h + 10) Object.assign(d, drop(w, h))
}

/** Rain on glass: droplets condensing, then running down and leaving a faint trail. Behind them, thin rain. */
export const glassDrops: ScenePainterFactory = (w, h, count, colours, tune: SceneTune) => {
  const list = Array.from({ length: count }, () => drop(w, h))
  const behind = rain(w, h, Math.round(count * 0.6), colours, tune)
  return {
    frame(ctx, dt, t) {
      behind.frame(ctx, dt, t)
      ctx.strokeStyle = colours.accent
      ctx.globalAlpha = 0.16
      ctx.lineWidth = 1.2
      ctx.beginPath()
      for (const d of list) {
        stepDrop(d, dt, w, h)
        if (d.slide > 0) {
          ctx.moveTo(d.x, d.from)
          ctx.lineTo(d.x, d.y - d.r)
        }
      }
      ctx.stroke()
      ctx.fillStyle = colours.accent
      ctx.globalAlpha = 0.4
      ctx.beginPath()
      for (const d of list) {
        ctx.moveTo(d.x + d.r, d.y)
        ctx.arc(d.x, d.y, d.r, 0, TAU)
      }
      ctx.fill()
      ctx.globalAlpha = 1
    },
  }
}
