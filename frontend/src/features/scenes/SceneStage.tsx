import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useThemeLayers } from '../theme/useThemeLayers'
import { resolveSceneTransition, type ResolvedTransition, type SceneTransitionChoice } from '../worlds/transitions/resolve'
import type { OriginRect } from '../worlds/transitions/types'
import { sceneHeadingId, SceneLayerContext } from './sceneLayer'
import {
  focusIsElsewhere,
  focusScene,
  keepSceneFocus,
  measureStage,
  morphLayerTheme,
  SETTLED,
  whenAborted,
  type SceneInfo,
  type SceneLoad,
  type SceneMorph,
  type StageGeometry,
} from './stage'
import styles from './SceneStage.module.scss'

interface Layer {
  id: number
  key: string
}

interface SceneStageProps {
  /** The scene to show (a chapter slug). A change runs a transition to it; the URL drives it, so back/forward work. */
  target: string
  /** Where the navigation started (the clicked card), for effects that open from a point. */
  origin?: OriginRect
  load: SceneLoad
  render: (key: string) => ReactNode
  /** Tests inject these; the app uses the transition registry and ThemeEngine. */
  transitionFor?: (choice: SceneTransitionChoice, reducedMotion: boolean) => ResolvedTransition
  morph?: SceneMorph
  /** Settled on a new scene (after its focus and announcement), with the id its title heading carries. */
  onSettle?: (key: string, headingId: string) => void
  /** Prefix of the layers' heading ids, unique per stage when a page holds several. */
  headingPrefix?: string
}

/** The transition into `info`, or null when choosing one throws (the stage then settles on the scene without one). */
function chooseTransition(transitionFor: NonNullable<SceneStageProps['transitionFor']>, info: SceneInfo | null, reducedMotion: boolean): ResolvedTransition | null {
  try {
    return transitionFor(info ?? { theme: null }, reducedMotion)
  } catch {
    return null
  }
}

/**
 * The chapter stage (docs/our-world-plan.md, Part D), WorldStage generalised. A new `target` preloads that scene (data
 * plus its first photos decoded), mounts it over the current one, runs its transition and the theme morph on the same
 * clock, unmounts the old scene, then moves focus to the new heading (announcing the title only when it cannot). A newer target cuts a
 * running transition short: its animations cancel, it settles on its own scene, and the stage goes on from there to
 * the newest target. Unmounting cancels everything.
 */
export function SceneStage({ target, origin, load, render, transitionFor = resolveSceneTransition, morph = morphLayerTheme, onSettle, headingPrefix }: SceneStageProps) {
  const reduced = useReducedMotion()
  const { mode } = useThemeLayers()
  const [layers, setLayers] = useState<Layer[]>(() => [{ id: 0, key: target }])
  const [geometry, setGeometry] = useState<StageGeometry | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const current = useRef<Layer>(layers[0]!)
  const nextId = useRef(1)
  const busy = useRef(false)
  const alive = useRef(false)
  const pending = useRef<AbortController | null>(null)
  const chain = useRef<Promise<void>>(Promise.resolve())
  const infos = useRef(new Map<string, SceneInfo>())
  const elements = useRef(new Map<number, HTMLElement>())
  const stageRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const latest = useRef({ load, transitionFor, morph, onSettle, origin, reduced, mode, headingPrefix })
  const stopFocusWatch = useRef<() => void>(() => undefined)

  useEffect(() => {
    latest.current = { load, transitionFor, morph, onSettle, origin, reduced, mode, headingPrefix }
  })

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      pending.current?.abort()
      stopFocusWatch.current()
    }
  }, [])

  useEffect(() => {
    if (!busy.current && target === current.current.key) return
    const controller = new AbortController()
    pending.current?.abort()
    pending.current = controller
    busy.current = true
    const { load: loadScene, origin: from } = latest.current
    const preload = loadScene(target, controller.signal)

    const go = async () => {
      const { signal } = controller
      const stopped = () => signal.aborted || !alive.current
      try {
        const before = current.current
        if (stopped() || before.key === target) return
        const known = infos.current.get(before.key)
        const loaded = await Promise.race([Promise.all([preload, known ?? latest.current.load(before.key, signal, 'current')]), whenAborted(signal)])
        const stage = stageRef.current
        const box = boxRef.current
        if (!loaded || stopped() || !stage || !box) return
        const [toInfo, fromInfo] = loaded
        // only a scene that loaded is remembered: a failed one is asked again next time
        if (toInfo) infos.current.set(target, toInfo)
        if (fromInfo) infos.current.set(before.key, fromInfo)

        const reducedMotion = latest.current.reduced
        const chosen = chooseTransition(latest.current.transitionFor, toInfo, reducedMotion)
        // a lazy effect's chunk loads before the next scene mounts, so the first frame painted is already the effect's
        if (chosen?.entry.preload) await Promise.race([chosen.entry.preload(), whenAborted(signal)])
        if (stopped()) return

        const { scroller, geometry: frozen } = measureStage(stage)
        const next: Layer = { id: nextId.current++, key: target }
        // the scroller holds still while both layers sit in the frozen box (wheel, keys and scrollbar alike). A
        // listener rather than overflow:hidden: it also catches programmatic scrolls (focus, scrollIntoView), and the
        // scroller's own style (the world frame, the admin preview) is not the stage's to change.
        const held = scroller.scrollTop
        const hold = () => {
          if (scroller.scrollTop !== held) scroller.scrollTop = held
        }
        scroller.addEventListener('scroll', hold)
        let morphing = SETTLED
        try {
          stopFocusWatch.current()
          flushSync(() => {
            setLayers([before, next])
            setGeometry(frozen)
          })
          const fromEl = elements.current.get(before.id)
          const toEl = elements.current.get(next.id)
          if (fromEl) fromEl.scrollTop = frozen.fromScroll

          // no transition (it failed to resolve): the next scene simply takes over
          if (chosen) {
            const clock = { durationMs: chosen.durationMs, easing: chosen.easing }
            const fromTheme = fromInfo?.theme ?? null
            const toTheme = toInfo?.theme ?? null
            // reduced motion shows the new look at once, as SceneScope does
            morphing = !reducedMotion && toEl ? latest.current.morph(toEl, fromTheme, toTheme, latest.current.mode, clock) : SETTLED
            signal.addEventListener('abort', morphing.cancel, { once: true })
            if (fromEl && toEl) {
              await chosen.entry.run({ from: fromEl, to: toEl, container: box, fromTheme, toTheme, reducedMotion, ...clock, origin: from, title: toInfo?.title, signal })
            }
          }
        } catch {
          // an effect that breaks must not strand the viewer between chapters: settle on the next one anyway
        } finally {
          morphing.cancel()
          scroller.removeEventListener('scroll', hold)
          for (const fx of box.querySelectorAll('[data-transition-fx]')) fx.remove()
        }
        if (!alive.current) return

        current.current = next
        flushSync(() => {
          setLayers([next])
          setGeometry(null)
        })
        scroller.scrollTop = 0
        // only the newest navigation speaks: a superseded one hands straight on to the next transition
        if (pending.current !== controller) return
        const settled = elements.current.get(next.id)
        const moveFocus = !!settled && !focusIsElsewhere(stage)
        const onHeading = moveFocus && focusScene(settled)
        if (moveFocus) stopFocusWatch.current = keepSceneFocus(settled)
        // a focused heading is read out already: the live region speaks only when focus could not land on one
        setAnnouncement(onHeading ? '' : toInfo?.title || settled?.querySelector('h1, h2')?.textContent?.trim() || '')
        latest.current.onSettle?.(target, sceneHeadingId(next.id, latest.current.headingPrefix))
      } finally {
        if (pending.current === controller) {
          pending.current = null
          busy.current = false
        }
      }
    }
    chain.current = chain.current.then(go).catch(() => undefined)
  }, [target])

  const moving = layers.length > 1 ? geometry : null
  const top = layers.length - 1
  return (
    <div ref={stageRef} className={styles.stage} style={moving ? { height: moving.stageHeight } : undefined}>
      <div ref={boxRef} className={styles.box} data-moving={moving ? '' : undefined} style={moving ? { top: moving.top, height: moving.height } : undefined}>
        {layers.map((layer, i) => (
          <div
            key={layer.id}
            ref={(el) => {
              if (el) elements.current.set(layer.id, el)
              else elements.current.delete(layer.id)
            }}
            className={styles.layer}
            data-scene-layer={layer.key}
            inert={layers.length > 1}
            style={moving && i === top ? { paddingTop: moving.toPad } : undefined}
          >
            <SceneLayerContext.Provider value={{ headingId: sceneHeadingId(layer.id, headingPrefix), paused: layers.length > 1 && i === 0 }}>
              {render(layer.key)}
            </SceneLayerContext.Provider>
          </div>
        ))}
      </div>
      <p className={styles.srOnly} aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
    </div>
  )
}
