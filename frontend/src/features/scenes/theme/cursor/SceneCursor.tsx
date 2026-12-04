import { useEffect, useRef, type RefObject } from 'react'
import { useReducedMotion } from '../../../../hooks/useReducedMotion'
import { cursorAllowed, useFinePointer, type CursorId } from './gate'
import { startTrail, type TrailKind } from './trail'
import styles from './Cursor.module.scss'

/** What a magnetic cursor is pulled to. */
const MAGNETS = 'a, button, [role="button"], input, select, textarea, summary'
const PULL = 0.6

interface CursorProps {
  kind: CursorId | null | undefined
  /** The `[data-theme-scope]` element: every listener lives on it, so the effect never leaves the chapter. */
  scope: RefObject<HTMLElement | null>
  colours: { accent: string; glow: string }
}

/** Where the cursor ring should head: the pointer, or (magnetic) most of the way to the control under it. */
function target(e: PointerEvent, scope: HTMLElement, magnetic: boolean): { x: number; y: number; snapped: boolean } {
  const magnet = magnetic && e.target instanceof Element ? e.target.closest(MAGNETS) : null
  if (!magnet || !scope.contains(magnet)) return { x: e.clientX, y: e.clientY, snapped: false }
  const r = magnet.getBoundingClientRect()
  const cx = r.left + r.width / 2
  const cy = r.top + r.height / 2
  return { x: e.clientX + (cx - e.clientX) * PULL, y: e.clientY + (cy - e.clientY) * PULL, snapped: true }
}

/** glow / magnetic: a soft ring easing after the pointer (rAF lerp on transform), only while it moves. */
function Follower({ scope, magnetic }: { scope: RefObject<HTMLElement | null>; magnetic: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const host = scope.current
    const dot = ref.current
    if (!host || !dot) return
    let raf = 0
    const at = { x: 0, y: 0 }
    const to = { x: 0, y: 0, snapped: false }
    const step = () => {
      at.x += (to.x - at.x) * 0.22
      at.y += (to.y - at.y) * 0.22
      dot.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0) scale(${to.snapped ? 1.8 : 1})`
      raf = Math.abs(to.x - at.x) + Math.abs(to.y - at.y) > 0.3 ? requestAnimationFrame(step) : 0
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      if (!dot.dataset.on) Object.assign(at, { x: e.clientX, y: e.clientY })
      Object.assign(to, target(e, host, magnetic))
      dot.dataset.on = ''
      if (!raf) raf = requestAnimationFrame(step)
    }
    const leave = () => delete dot.dataset.on
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(raf)
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerleave', leave)
    }
  }, [scope, magnetic])

  return <span ref={ref} className={magnetic ? `${styles.ring} ${styles.magnetic}` : styles.ring} aria-hidden="true" />
}

/** trail-hearts / trail-sparkles: a canvas of small sprites shed by the pointer, drawn only while any are alive. */
function Trail({ scope, kind, colours }: { scope: RefObject<HTMLElement | null>; kind: TrailKind; colours: CursorProps['colours'] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { accent, glow } = colours
  useEffect(() => {
    const host = scope.current
    const canvas = ref.current
    return host && canvas ? startTrail(host, canvas, kind, { accent, glow }) : undefined
  }, [scope, kind, accent, glow])
  return <canvas ref={ref} className={styles.trail} aria-hidden="true" />
}

/** The theme's cursor effect: desktop fine pointers only, never on touch or under reduced motion. */
export function SceneCursor({ kind, scope, colours }: CursorProps) {
  const fine = useFinePointer()
  const reduced = useReducedMotion()
  if (!cursorAllowed(kind, fine, reduced)) return null
  if (kind === 'glow' || kind === 'magnetic') return <Follower scope={scope} magnetic={kind === 'magnetic'} />
  return <Trail scope={scope} kind={kind === 'trail-hearts' ? 'hearts' : 'sparkles'} colours={colours} />
}
