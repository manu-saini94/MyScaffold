import { crossfade, reducedCrossfade } from './crossfade'
import { centreOf, eachFrame, lightEffects, timeline } from './play'
import type { Transition } from './types'
import styles from './Phase3.module.scss'

/** Particles at most: on a capable device, and on phones, low-end devices and the data saver (play.ts lightEffects). */
export const PARTICLES_MAX = 2800
export const PARTICLES_LIGHT = 1200
/** The canvas pixel ratio at most, by the same split. */
const DPR_MAX = 1.5
/** The share of the run a particle takes from its release until it is gone. */
const FLIGHT = 0.45
/** Releases spread over this share of the run, nearest the centre first, plus a little jitter. */
const SPREAD = 0.4
const JITTER = 0.08

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** Columns and rows of particles over a `width` × `height` area: square cells, never more than `max` of them. */
export function particleGrid(width: number, height: number, max: number): { cols: number; rows: number } {
  if (!(width > 0) || !(height > 0) || max < 1) return { cols: 0, rows: 0 }
  const cell = Math.sqrt((width * height) / max)
  const cols = Math.max(1, Math.min(max, Math.floor(width / cell)))
  const rows = Math.max(1, Math.min(Math.floor(max / cols), Math.floor(height / cell)))
  return { cols, rows }
}

/** The overlap of two boxes, or null when they do not meet. */
export function overlap(a: Box, b: Box): Box | null {
  const left = Math.max(a.left, b.left)
  const top = Math.max(a.top, b.top)
  const width = Math.min(a.left + a.width, b.left + b.width) - left
  const height = Math.min(a.top + a.height, b.top + b.height) - top
  return width > 0 && height > 0 ? { left, top, width, height } : null
}

export interface Hero {
  img: HTMLImageElement
  /** The image element's box, and the part of it on the stage, in viewport coordinates. */
  rect: Box
  visible: Box
}

/** The scene's hero: the decoded image showing the most of itself on the stage (`stage` in viewport coordinates). */
export function heroImage(layer: HTMLElement, stage: Box): Hero | null {
  let best: Hero | null = null
  let bestArea = 0
  for (const img of layer.querySelectorAll('img')) {
    if (!img.complete || !img.naturalWidth) continue
    const rect = img.getBoundingClientRect()
    const visible = overlap(rect, stage)
    const area = visible ? visible.width * visible.height : 0
    if (visible && area > bestArea) {
      best = { img, rect, visible }
      bestArea = area
    }
  }
  return best
}

/**
 * The part of the image's own pixels that shows in `visible`: the whole picture stretched for most fits, the centred
 * crop for `object-fit: cover` (the layouts' photos; object-position is taken as centred).
 */
export function sourceBox(natural: { width: number; height: number }, rect: Box, visible: Box, fit: string): Box {
  let width = natural.width
  let height = natural.height
  let left = 0
  let top = 0
  if (fit === 'cover') {
    const scale = Math.max(rect.width / natural.width, rect.height / natural.height)
    width = rect.width / scale
    height = rect.height / scale
    left = (natural.width - width) / 2
    top = (natural.height - height) / 2
  }
  const fx = width / rect.width
  const fy = height / rect.height
  return { left: left + (visible.left - rect.left) * fx, top: top + (visible.top - rect.top) * fy, width: visible.width * fx, height: visible.height * fy }
}

/** A small seeded random source (mulberry32): the same picture always dissolves the same way. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Particles {
  count: number
  /** Each particle's cell (top left, stage coordinates), its flight and its release moment (0..1 of the run). */
  x: Float32Array
  y: Float32Array
  vx: Float32Array
  vy: Float32Array
  release: Float32Array
  cellW: number
  cellH: number
  /** The particles of each colour, by bucket: one fill per colour each frame. */
  colours: string[]
  buckets: number[][]
}

/**
 * One particle per sampled pixel of `data` (cols × rows RGBA, see particleGrid) laid over `area` (stage
 * coordinates): released nearest `centre` first, flying outward and up. Transparent pixels make no particle.
 */
export function makeParticles(data: Uint8ClampedArray, cols: number, rows: number, area: Box, centre: { x: number; y: number }, random: () => number): Particles {
  const total = cols * rows
  const x = new Float32Array(total)
  const y = new Float32Array(total)
  const vx = new Float32Array(total)
  const vy = new Float32Array(total)
  const release = new Float32Array(total)
  const cellW = area.width / cols
  const cellH = area.height / rows
  const reach = Math.hypot(Math.max(Math.abs(centre.x - area.left), Math.abs(area.left + area.width - centre.x)), Math.max(Math.abs(centre.y - area.top), Math.abs(area.top + area.height - centre.y))) || 1
  const travel = Math.hypot(area.width, area.height) * 0.5
  const colours: string[] = []
  const buckets: number[][] = []
  const bucketOf = new Map<string, number>()
  let count = 0
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = (r * cols + c) * 4
      if (data[p + 3]! < 16) continue
      const px = area.left + c * cellW
      const py = area.top + r * cellH
      const dx = px + cellW / 2 - centre.x
      const dy = py + cellH / 2 - centre.y
      const angle = Math.atan2(dy, dx) + (random() - 0.5) * 1.2
      const speed = travel * (0.3 + random() * 0.7)
      x[count] = px
      y[count] = py
      vx[count] = Math.cos(angle) * speed
      vy[count] = Math.sin(angle) * speed - travel * 0.35
      release[count] = SPREAD * (Math.hypot(dx, dy) / reach) + random() * JITTER
      // 5 bits a channel: a photo falls into a few hundred colours at most
      const key = `rgb(${data[p]! & 0xf8} ${data[p + 1]! & 0xf8} ${data[p + 2]! & 0xf8})`
      let b = bucketOf.get(key)
      if (b === undefined) {
        b = colours.length
        bucketOf.set(key, b)
        colours.push(key)
        buckets.push([])
      }
      buckets[b]!.push(count)
      count++
    }
  }
  return { count, x, y, vx, vy, release, cellW, cellH, colours, buckets }
}

/** A particle's flight at `p` of the run: 0 before its release, 1 once it is gone. */
export function flightOf(release: number, p: number): number {
  return Math.min(1, Math.max(0, (p - release) / FLIGHT))
}

function canvas2d(width: number, height: number): CanvasRenderingContext2D | null {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c.getContext('2d')
}

/**
 * The current scene's hero photo crumbles into particles: a sharp copy of it sits on a canvas over the stage, and cell
 * by cell, nearest the clicked card (or the centre) first, each piece flies off, shrinks and is gone, while the next
 * scene fades in beneath. Canvas 2D, at most PARTICLES_MAX pieces (fewer on light devices). Without a photo on screen,
 * a canvas or readable pixels, it is the crossfade.
 */
export const particleDissolve: Transition = async (ctx) => {
  const reduced = reducedCrossfade(ctx)
  if (reduced) return reduced
  const stage = ctx.container.getBoundingClientRect()
  const hero = heroImage(ctx.from, stage)
  const light = lightEffects()
  const { cols, rows } = hero ? particleGrid(hero.visible.width, hero.visible.height, light ? PARTICLES_LIGHT : PARTICLES_MAX) : { cols: 0, rows: 0 }
  if (!hero || !cols) return crossfade.run(ctx)

  const dpr = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, light ? 1 : DPR_MAX)
  const W = Math.round(stage.width * dpr)
  const H = Math.round(stage.height * dpr)
  const sample = canvas2d(cols, rows)
  const backing = canvas2d(W, H)
  const paint = canvas2d(W, H)
  try {
    if (!sample || !backing || !paint) return crossfade.run(ctx)
    const area = { ...hero.visible, left: hero.visible.left - stage.left, top: hero.visible.top - stage.top }
    const src = sourceBox({ width: hero.img.naturalWidth, height: hero.img.naturalHeight }, hero.rect, hero.visible, getComputedStyle(hero.img).objectFit)
    let pixels: Uint8ClampedArray
    try {
      sample.drawImage(hero.img, src.left, src.top, src.width, src.height, 0, 0, cols, rows)
      pixels = sample.getImageData(0, 0, cols, rows).data
      backing.drawImage(hero.img, src.left, src.top, src.width, src.height, area.left * dpr, area.top * dpr, area.width * dpr, area.height * dpr)
    } catch {
      // a photo the canvas may not read (another origin): nothing to dissolve
      return crossfade.run(ctx)
    }
    const parts = makeParticles(pixels, cols, rows, area, centreOf(stage, ctx.origin), seeded(cols * 7919 + rows))

    const t = timeline(ctx)
    const canvas = t.adopt(paint.canvas)
    canvas.className = styles.particles!
    const released = new Uint8Array(parts.count)
    // a cell leaves the copy exactly once; edges on whole device pixels so neighbours share them (no seams)
    const edge = (v: number) => Math.round(v * dpr)
    const draw = (p: number) => {
      for (let i = 0; i < parts.count; i++) {
        if (released[i] || p < parts.release[i]!) continue
        released[i] = 1
        const l = edge(parts.x[i]!)
        const tp = edge(parts.y[i]!)
        backing.clearRect(l, tp, edge(parts.x[i]! + parts.cellW) - l, edge(parts.y[i]! + parts.cellH) - tp)
      }
      paint.setTransform(1, 0, 0, 1, 0, 0)
      paint.clearRect(0, 0, W, H)
      paint.drawImage(backing.canvas, 0, 0)
      paint.setTransform(dpr, 0, 0, dpr, 0, 0)
      for (let b = 0; b < parts.buckets.length; b++) {
        paint.fillStyle = parts.colours[b]!
        paint.beginPath()
        for (const i of parts.buckets[b]!) {
          const f = flightOf(parts.release[i]!, p)
          if (f <= 0 || f >= 1) continue
          const w = parts.cellW * (1 - f)
          const h = parts.cellH * (1 - f)
          paint.rect(parts.x[i]! + parts.vx[i]! * f + (parts.cellW - w) / 2, parts.y[i]! + parts.vy[i]! * f + (parts.cellH - h) / 2, w, h)
        }
        paint.fill()
      }
    }
    draw(0)

    const driver = t.play(canvas, [{ opacity: 1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }])
    // the photo itself steps aside: its copy on the canvas is what crumbles
    t.play(hero.img, [{ opacity: 0 }, { opacity: 0 }])
    t.play(ctx.to, [{ opacity: 0 }, { opacity: 0, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 1 }])
    eachFrame(driver, draw)
    await t.settle()
  } finally {
    // give the pixels back now: iOS keeps a canvas's memory until its size is zero, and caps the total
    for (const c of [sample, backing, paint]) {
      if (!c) continue
      c.canvas.width = 0
      c.canvas.height = 0
    }
  }
}
