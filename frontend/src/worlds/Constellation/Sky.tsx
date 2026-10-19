import { useEffect, useRef } from 'react'
import { useParticleKind } from '../../features/theme/useParticleKind'
import { skyStars, type SkyStar } from './heart'
import styles from './Constellation.module.scss'

const STEADY = skyStars(110, 20261002)
const TWINKLE = skyStars(46, 14022027)

/** Stars are drawn in the night ink of the active theme; read at draw time so a mode or midnight change repaints them. */
function paint(canvas: HTMLCanvasElement, stars: SkyStar[]) {
  const ctx = canvas.getContext?.('2d')
  const { width, height } = canvas.getBoundingClientRect()
  if (!ctx || !width || !height) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = getComputedStyle(canvas).getPropertyValue('--night-ink').trim()
  for (const s of stars) {
    const x = s.x * width
    const y = s.y * height
    if (s.r > 1) {
      // a soft halo: two wide, faint discs under the star
      ctx.globalAlpha = s.a * 0.1
      ctx.beginPath()
      ctx.arc(x, y, s.r * 3.4, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = s.a * 0.2
      ctx.beginPath()
      ctx.arc(x, y, s.r * 2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = s.a
    ctx.beginPath()
    ctx.arc(x, y, s.r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

/**
 * Background stars: two canvases painted once (and again on resize). The second one twinkles with a CSS opacity
 * animation, so the motion costs nothing per frame on the main thread.
 */
export function Sky() {
  const { tone } = useParticleKind()
  const steady = useRef<HTMLCanvasElement>(null)
  const twinkle = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const draw = () => {
      if (steady.current) paint(steady.current, STEADY)
      if (twinkle.current) paint(twinkle.current, TWINKLE)
    }
    draw()
    if (typeof ResizeObserver === 'undefined' || !steady.current) return
    let frame = 0
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(draw)
    })
    ro.observe(steady.current)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
    }
  }, [tone])

  return (
    <>
      <canvas ref={steady} className={styles.skyCanvas} aria-hidden="true" />
      <canvas ref={twinkle} className={`${styles.skyCanvas} ${styles.twinkle}`} aria-hidden="true" />
    </>
  )
}
