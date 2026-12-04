import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import type { Painter } from '../../worlds/ambient/draw'
import { watchActivity } from './activity'
import { deviceFactor, maxDpr, particleCount, readDevice, type MotionLevel } from './budget'
import { tuneFrom, type SceneAmbientProps, type SceneColours, type ScenePainterFactory, type SceneTune } from './types'

/** A layer's designed density: one particle per `perPx` CSS px², within [min, max] before the device factor. */
export interface Sizing {
  perPx: number
  min: number
  max: number
}

/** An outside reason to hold a layer still for a while (a scroll, a transition): the loop stops, nothing re-seeds. */
export interface Hold {
  held: () => boolean
  /** Calls `onChange` whenever `held()` may have changed; returns the unsubscribe. */
  subscribe: (onChange: () => void) => () => void
}

export interface CanvasRun {
  factory: ScenePainterFactory
  colours: SceneColours
  tune: SceneTune
  density: number
  /** Multiplies time: 1 as designed, 0 holds the first frame. */
  speed: number
  motion: MotionLevel
  sizing: Sizing
  /** Reduced motion (or speed 0): paint one frame and never start the loop. */
  still: boolean
  /** Optional: paint at most this many frames a second (the rest are skipped, their time added to the next dt). */
  fps?: number
  /** Optional: a lower pixel-ratio cap than the budget's. */
  dprCap?: number
  /** Optional: holds the loop while held. */
  hold?: Hold
}

const RESIZE_SETTLE_MS = 120

/**
 * Calls `onResize` once the host's size has settled (a ResizeObserver, debounced; window resize where there is no
 * observer). Returns the stop.
 */
export function watchResize(host: HTMLElement, onResize: () => void): () => void {
  let timer = 0
  const settle = () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(onResize, RESIZE_SETTLE_MS)
  }
  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(settle)
    observer.observe(host)
    return () => {
      window.clearTimeout(timer)
      observer.disconnect()
    }
  }
  window.addEventListener('resize', settle)
  return () => {
    window.clearTimeout(timer)
    window.removeEventListener('resize', settle)
  }
}

/** Sizes the canvas for `w` x `h` (pixel ratio capped by the budget) and seeds a painter with the budgeted count. */
function seed(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, w: number, h: number, run: CanvasRun): Painter {
  const factor = deviceFactor(readDevice(w), run.motion)
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr(factor), run.dprCap ?? Infinity)
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const count = particleCount({ w, h, ...run.sizing, density: run.density, factor })
  return run.factory(w, h, count, run.colours, run.tune)
}

/**
 * One rAF loop calling `step(dt)` with dt scaled by `speed`; `sync(running)` starts or stops it. With `fps`, a frame
 * that comes sooner than 1/fps after the last painted one is skipped (a 1 ms slack keeps 60 Hz frames on a 30 cap).
 */
function frameLoop(step: (dt: number) => void, speed: number, fps?: number) {
  const interval = fps ? 1000 / fps - 1 : 0
  let raf = 0
  let last = 0
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop)
    if (now - last < interval) return
    const dt = Math.min(0.05, (now - last) / 1000) * speed
    last = now
    step(dt)
  }
  const stop = () => {
    cancelAnimationFrame(raf)
    raf = 0
  }
  const sync = (running: boolean) => {
    stop()
    if (running) {
      last = performance.now()
      raf = requestAnimationFrame(loop)
    }
  }
  return { sync, stop }
}

/**
 * Runs a painter on `canvas`, sized to its parent: one rAF loop, the pixel ratio capped, the particle count from the
 * budget. The loop runs only while the tab is visible and the canvas is on screen; a still layer paints one frame. A
 * resize re-seeds the painter only when the size really changed. Returns the stop.
 */
export function runCanvas(canvas: HTMLCanvasElement, run: CanvasRun): () => void {
  const ctx = canvas.getContext('2d')
  const host = canvas.parentElement
  if (!ctx || !host) return () => undefined

  const state = { w: -1, h: -1, t: 0, scene: null as Painter | null }
  const paint = (dt: number) => {
    ctx.clearRect(0, 0, state.w, state.h)
    state.scene?.frame(ctx, dt, state.t)
  }
  const resize = () => {
    const w = host.clientWidth
    const h = host.clientHeight
    if (w === state.w && h === state.h) return
    Object.assign(state, { w, h, scene: seed(canvas, ctx, w, h, run) })
    paint(0) // the first frame; a still layer keeps it
  }
  const loop = frameLoop(
    (dt) => {
      state.t += dt
      paint(dt)
    },
    run.speed,
    run.fps,
  )

  resize()
  let active = false
  const sync = () => loop.sync(active && !run.still && !run.hold?.held())
  const stopWatching = watchActivity(canvas, (running) => {
    active = running
    sync()
  })
  const stopHolding = run.hold?.subscribe(sync)
  const stopResizing = watchResize(host, resize)
  return () => {
    loop.stop()
    stopWatching()
    stopHolding?.()
    stopResizing()
  }
}

/** The optional knobs of a run (CanvasRun.fps, dprCap, hold); pass stable values, a change restarts the layer. */
export type CanvasKnobs = Pick<CanvasRun, 'fps' | 'dprCap' | 'hold'>

/** runCanvas on the returned canvas ref, restarted when the theme's ambient block or reduced motion changes. */
export function useSceneCanvas(factory: ScenePainterFactory, ambient: SceneAmbientProps, sizing: Sizing, knobs: CanvasKnobs = {}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  const { colours, density, speed, params, motion } = ambient
  const { accent, accent2, glow } = colours
  // params arrive as a fresh object per render: compare them by value
  const paramsKey = JSON.stringify(params)
  const { fps, dprCap, hold } = knobs

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    return runCanvas(canvas, {
      factory,
      colours: { accent, accent2, glow },
      tune: tuneFrom(JSON.parse(paramsKey) as SceneAmbientProps['params']),
      density,
      speed,
      motion,
      sizing,
      still: reduced || speed <= 0,
      fps,
      dprCap,
      hold,
    })
  }, [factory, accent, accent2, glow, density, speed, paramsKey, motion, sizing, reduced, fps, dprCap, hold])

  return ref
}
