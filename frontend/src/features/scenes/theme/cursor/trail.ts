/** The pointer trail behind trail-hearts and trail-sparkles: one canvas, a capped pool, a loop only while it draws. */

export type TrailKind = 'hearts' | 'sparkles'

interface Mote {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  size: number
  tint: boolean
}

const LIFE = 0.9
const MAX = 60
const EVERY_MS = 18
const MAX_DPR = 1.5

function heart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath()
  ctx.moveTo(x, y + s * 0.35)
  ctx.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.45, y - s * 1.05, x, y - s * 0.45)
  ctx.bezierCurveTo(x + s * 0.45, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35)
  ctx.fill()
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath()
  ctx.moveTo(x, y - s)
  ctx.quadraticCurveTo(x, y, x + s, y)
  ctx.quadraticCurveTo(x, y, x, y + s)
  ctx.quadraticCurveTo(x, y, x - s, y)
  ctx.quadraticCurveTo(x, y, x, y - s)
  ctx.fill()
}

type Draw = (ctx: CanvasRenderingContext2D, x: number, y: number, s: number) => void
type Colours = { accent: string; glow: string }

/** Sizes the viewport-wide canvas (pixel ratio capped). */
function sizeTrail(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
  canvas.width = Math.round(window.innerWidth * dpr)
  canvas.height = Math.round(window.innerHeight * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}

/** Ages, moves and draws every mote by `dt`; drops the faded ones. */
function drawMotes(ctx: CanvasRenderingContext2D, motes: Mote[], dt: number, draw: Draw, colours: Colours) {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
  for (let i = motes.length - 1; i >= 0; i--) {
    const m = motes[i]!
    m.life -= dt
    if (m.life <= 0) {
      motes.splice(i, 1)
      continue
    }
    m.x += m.vx * dt
    m.y += m.vy * dt
    ctx.globalAlpha = m.life / LIFE
    ctx.fillStyle = m.tint ? colours.glow : colours.accent
    draw(ctx, m.x, m.y, m.size * (0.6 + 0.4 * (m.life / LIFE)))
  }
  ctx.globalAlpha = 1
}

/** A new mote at the pointer, the oldest dropped once the pool is full. */
function shed(motes: Mote[], e: PointerEvent) {
  if (motes.length >= MAX) motes.shift()
  motes.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - 0.5) * 30, vy: -18 - Math.random() * 24, life: LIFE, size: 4 + Math.random() * 4, tint: Math.random() < 0.4 })
}

/**
 * Sheds motes at the pointer while it moves over `host` (mouse only) and draws them on `canvas` (fixed over the
 * viewport, inside the scope) until they fade. The loop runs only while motes are alive. Returns the stop.
 */
export function startTrail(host: HTMLElement, canvas: HTMLCanvasElement, kind: TrailKind, colours: Colours): () => void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => undefined
  const motes: Mote[] = []
  const draw = kind === 'hearts' ? heart : sparkle
  let raf = 0
  let last = 0
  let lastSpawn = 0

  const frame = (now: number) => {
    drawMotes(ctx, motes, Math.min(0.05, (now - last) / 1000), draw, colours)
    last = now
    raf = motes.length > 0 ? requestAnimationFrame(frame) : 0
  }
  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.timeStamp - lastSpawn < EVERY_MS) return
    lastSpawn = e.timeStamp
    shed(motes, e)
    if (!raf) {
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }
  const resize = () => sizeTrail(canvas, ctx)

  resize()
  host.addEventListener('pointermove', move)
  window.addEventListener('resize', resize)
  return () => {
    cancelAnimationFrame(raf)
    host.removeEventListener('pointermove', move)
    window.removeEventListener('resize', resize)
  }
}
