/**
 * The pieces of SceneStage that are not React: what a scene tells the stage, the theme morph on the transition's
 * clock, the frozen geometry of a transition, and where focus lands after one.
 */
import type { Mode } from '../../themes/registry'
import { findScrollParent } from '../world/scrollParent'
import type { SceneTransitionChoice } from '../worlds/transitions/resolve'
import type { ThemeDefinition } from './theme/schema'
import { applyTheme, sceneImageSize, SCOPE_ATTR, type Applied } from './theme/ThemeEngine'

/** What the stage needs to know of a scene: its title (announced, typed, revealed), theme and transition settings. */
export interface SceneInfo extends SceneTransitionChoice {
  title: string
}

/**
 * Preloads a scene (data, first photos decoded) and describes it; null when it did not load (crossfade, no morph).
 * Once `signal` aborts (a newer navigation) it stops: no more photo decodes, and it resolves at once. `role` is
 * 'current' for the scene already on screen: its data is shared with its mounted view, so stopping must never cancel
 * that request (only let go of it); 'next' (the default) is the scene being preloaded.
 */
export type SceneLoad = (key: string, signal: AbortSignal, role?: 'next' | 'current') => Promise<SceneInfo | null>

/** The one clock of a transition: the effect and the theme morph both run on it. */
export interface SceneClock {
  durationMs: number
  easing: string
}

export type SceneMorph = (layer: HTMLElement, from: ThemeDefinition | null, to: ThemeDefinition | null, mode: Mode, clock: SceneClock) => Applied

export const SETTLED: Applied = { finished: Promise.resolve(), cancel: () => undefined }

/**
 * The next scene's theme scope starts in the old theme's colours and morphs to its own on the transition's clock
 * (ThemeEngine: one WAAPI animation of the registered colour tokens). Nothing to morph when either scene has no theme.
 */
export const morphLayerTheme: SceneMorph = (layer, from, to, mode, clock) => {
  const scope = layer.querySelector<HTMLElement>(`[${SCOPE_ATTR}]`)
  if (!scope || !from || !to) return SETTLED
  return applyTheme(scope, to, mode, { from, durationMs: clock.durationMs, easing: clock.easing, imageSize: sceneImageSize() })
}

/**
 * Where both layers sit while a transition runs, frozen at its start, in stage coordinates: a box over the visible
 * part of the scroller. `fromScroll` keeps the current scene where the viewer had scrolled it; `toPad` puts the next
 * scene exactly where it will rest once the scroller is back at the top, so nothing jumps when the stage settles.
 */
export interface StageGeometry {
  stageHeight: number
  top: number
  height: number
  fromScroll: number
  toPad: number
}

export function measureStage(stage: HTMLElement): { scroller: HTMLElement; geometry: StageGeometry } {
  const scroller = findScrollParent(stage)
  const root = scroller === document.documentElement || scroller === document.body
  const scrolled = scroller.scrollTop
  const offset = stage.getBoundingClientRect().top - (root ? 0 : scroller.getBoundingClientRect().top) + scrolled
  const height = scroller.clientHeight
  const top = Math.max(0, scrolled - offset)
  return {
    scroller,
    geometry: { stageHeight: Math.max(stage.offsetHeight, top + height), top, height, fromScroll: top, toPad: Math.min(scrolled, offset) },
  }
}

/** Moves focus to the scene's heading (or the layer itself) without scrolling; true when a heading took it. */
export function focusScene(layer: HTMLElement): boolean {
  const heading = layer.querySelector<HTMLElement>('h1, h2')
  const target = heading ?? layer
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
  target.focus({ preventScroll: true })
  return !!heading && document.activeElement === heading
}

/**
 * True when the viewer put focus somewhere else than the stage while it ran (the frame's music toggle, say): the
 * stage then leaves it there. The body, the stage itself and the frame around it do not count.
 */
export function focusIsElsewhere(stage: HTMLElement): boolean {
  const active = document.activeElement
  return !!active && active !== document.body && !stage.contains(active) && !active.contains(stage)
}

/**
 * Carries the stage's focus over the intro handoff: when the heading the stage focused leaves the page (the intro
 * card giving way to the story) and focus fell back to the body, it moves to the scene's new heading. It watches
 * only until the viewer acts (the first pointer press or key), so it never moves focus the viewer placed.
 * Returns the stop function.
 */
export function keepSceneFocus(layer: HTMLElement): () => void {
  if (typeof MutationObserver === 'undefined') return () => undefined
  const focused = document.activeElement
  const observer = new MutationObserver(() => {
    const lost = !document.activeElement || document.activeElement === document.body
    if (focused && !focused.isConnected && lost) {
      focusScene(layer)
      stop()
    }
  })
  const stop = () => {
    observer.disconnect()
    document.removeEventListener('pointerdown', stop, true)
    document.removeEventListener('keydown', stop, true)
  }
  observer.observe(layer, { childList: true, subtree: true })
  document.addEventListener('pointerdown', stop, true)
  document.addEventListener('keydown', stop, true)
  return stop
}

/** Resolves null once `signal` aborts (at once when it already has). */
export function whenAborted(signal: AbortSignal): Promise<null> {
  return new Promise((resolve) => {
    if (signal.aborted) resolve(null)
    else signal.addEventListener('abort', () => resolve(null), { once: true })
  })
}
