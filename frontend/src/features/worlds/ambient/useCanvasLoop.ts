import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import { densityFor, type Colours, type PainterFactory } from './draw'

const MAX_DPR = 1.75

/** The layer's own decoration accents (inherited from the world layer that hosts the canvas). */
function readColours(el: HTMLElement): Colours {
  const cs = getComputedStyle(el)
  const read = (name: string) => cs.getPropertyValue(`--${name}`).trim() || 'currentColor'
  return { accent: read('journey-accent'), accent2: read('journey-accent-2') }
}

/**
 * Runs `painter` on a canvas sized to its parent. Pauses while the tab is hidden, caps the pixel ratio, scales the
 * particle count with the area (fewer on phones) and, under reduced motion, paints one still frame. `tone` names the
 * active colours (the mode): a change re-reads them.
 */
export function useCanvasLoop(painter: PainterFactory, tone: string, perPx = 22000, min = 18, max = 120) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    const host = canvas?.parentElement
    if (!canvas || !ctx || !host) return

    let raf = 0
    let last = 0
    let start = 0
    let w = 0
    let h = 0
    let scene = painter(1, 1, 0, readColours(canvas))

    const paint = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      ctx.clearRect(0, 0, w, h)
      scene.frame(ctx, dt, (now - start) / 1000)
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      w = host.clientWidth
      h = host.clientHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      scene = painter(w, h, densityFor(w, h, perPx, min, max), readColours(canvas))
      if (reduced) paint(last) // one still frame
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      paint(now)
    }

    const sync = () => {
      cancelAnimationFrame(raf)
      raf = 0
      if (!reduced && !document.hidden) {
        last = performance.now()
        raf = requestAnimationFrame(loop)
      }
    }

    start = last = performance.now()
    resize()
    sync()
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', sync)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [painter, tone, reduced, perPx, min, max])

  return ref
}
