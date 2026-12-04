import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { flushSync } from 'react-dom'
import { useAppDispatch } from '../../app/hooks'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { makePreload, type Preload } from './preloadImages'
import { resolveTransition } from './transitions/registry'
import type { OriginRect, TransitionEntry } from './transitions/types'
import type { JourneyWorld } from './worlds.config'
import { WorldScene } from './WorldScene'
import styles from './Worlds.module.scss'

export interface GoOptions {
  /** The clicked card, where a portal opens. */
  origin?: OriginRect
}

export interface StageHandle {
  /** Transitions to `world`. Resolves false when ignored (already there, or a transition is running). */
  go: (world: JourneyWorld, options?: GoOptions) => Promise<boolean>
}

interface Layer {
  key: number
  world: JourneyWorld
}

interface WorldStageProps {
  initial: JourneyWorld
  handle?: Ref<StageHandle>
  /** Settled on a new world. */
  onChange?: (world: JourneyWorld) => void
  /** A transition started (true) or ended (false). */
  onBusy?: (busy: boolean) => void
  /** Tests inject these; the app uses the RTK Query preloader and the transition registry. */
  preload?: Preload
  transitionFor?: (id: string, reducedMotion: boolean) => TransitionEntry
  children?: ReactNode
}

/**
 * The journey's stage. Holds the current world; `go` preloads the next world (data + first photos decoded), mounts it
 * on top of the current one, awaits the transition, then unmounts the old world. One transition at a time.
 */
export function WorldStage({ initial, handle, onChange, onBusy, preload, transitionFor = resolveTransition, children }: WorldStageProps) {
  const dispatch = useAppDispatch()
  const loadNext = useMemo(() => preload ?? makePreload(dispatch), [preload, dispatch])
  const reduced = useReducedMotion()
  const reducedRef = useRef(reduced)
  const [layers, setLayers] = useState<Layer[]>(() => [{ key: 0, world: initial }])
  const current = useRef<Layer>(layers[0]!)
  const nextKey = useRef(1)
  const busy = useRef(false)
  const mounted = useRef(false)
  const container = useRef<HTMLDivElement>(null)
  const elements = useRef(new Map<number, HTMLElement>())
  const callbacks = useRef({ onChange, onBusy })

  useEffect(() => {
    reducedRef.current = reduced
    callbacks.current = { onChange, onBusy }
  })

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const go = useCallback(
    async (world: JourneyWorld, options: GoOptions = {}) => {
      const from = current.current
      if (busy.current || world.id === from.world.id) return false
      busy.current = true
      callbacks.current.onBusy?.(true)
      try {
        await loadNext(world)
        const reducedMotion = reducedRef.current
        const effect = transitionFor(world.enterTransition, reducedMotion)
        // a lazy effect's chunk loads before the next world mounts, so its first frame is already the effect's
        await effect.preload?.()
        if (!mounted.current) return false
        const to: Layer = { key: nextKey.current++, world }
        flushSync(() => setLayers([from, to]))
        const fromEl = elements.current.get(from.key)
        const toEl = elements.current.get(to.key)
        if (fromEl && toEl && container.current) {
          try {
            // journey worlds carry no scene theme: their colours live on the layers (--bg, --journey-accent)
            await effect.run({
              from: fromEl,
              to: toEl,
              container: container.current,
              fromTheme: null,
              toTheme: null,
              reducedMotion,
              durationMs: effect.duration,
              easing: effect.easing,
              origin: options.origin,
              title: world.title,
            })
          } catch {
            // an effect that breaks must not strand the viewer between worlds: settle on the next one anyway
          }
        }
        if (!mounted.current) return false
        current.current = to
        setLayers([to])
        callbacks.current.onChange?.(world)
        return true
      } finally {
        busy.current = false
        callbacks.current.onBusy?.(false)
      }
    },
    [loadNext, transitionFor],
  )

  useImperativeHandle(handle, () => ({ go }), [go])

  const settled = layers.length === 1
  return (
    <div ref={container} className={styles.stage} aria-busy={!settled}>
      {layers.map((layer) => (
        <WorldScene
          key={layer.key}
          world={layer.world}
          active={settled}
          onLayer={(el) => {
            if (el) elements.current.set(layer.key, el)
            else elements.current.delete(layer.key)
          }}
        />
      ))}
      {children}
    </div>
  )
}
