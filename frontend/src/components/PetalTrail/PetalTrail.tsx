import { useEffect, useRef } from 'react'
import { useFinePointer } from '../../features/scenes/theme/cursor/gate'
import { startTrail } from '../../features/scenes/theme/cursor/trail'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { readTokenColors } from '../Particles/cssColors'
import styles from './PetalTrail.module.scss'

interface PetalTrailProps {
  /** Identifies the active colour tokens (mode + midnight); a change re-reads them. */
  tone: string
  /** Something covers the home (an open world): the trail is removed. */
  covered?: boolean
}

function Canvas({ tone }: { tone: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    // red roses are the accent; the night ink is the cream of the white ones
    const c = readTokenColors(['accent', 'night-ink'])
    return startTrail(document.documentElement, canvas, 'petals', { accent: c.accent, glow: c['night-ink'] })
  }, [tone])
  return <canvas ref={ref} className={styles.canvas} aria-hidden="true" />
}

/** Rose petals shed by the mouse on the home page: desktop fine pointers only, never under reduced motion. */
export function PetalTrail({ tone, covered = false }: PetalTrailProps) {
  const fine = useFinePointer()
  const reduced = useReducedMotion()
  if (covered || !fine || reduced) return null
  return <Canvas tone={tone} />
}
