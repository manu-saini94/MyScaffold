// Test-only helpers for the scene layout tests. Never imported by app code.
import { vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { LazyMotion, domMax } from 'motion/react'
import type { ComponentType } from 'react'
import { moment, openWorld } from '../../../world/test-support'
import type { Moment } from '../../../../types/api'
import type { SceneLayoutProps } from '../registry'

/** `count` moments; `dated` gives them days in July 2021 (the first three) and March 2022 (the rest). */
export function moments(count: number, dated = false): Moment[] {
  return Array.from({ length: count }, (_, i) => ({
    ...moment(i + 1),
    happenedOn: dated ? (i < 3 ? `2021-07-${String(i + 1).padStart(2, '0')}` : `2022-03-${String(i + 1).padStart(2, '0')}`) : null,
  }))
}

/** Renders a layout; `setPaused` re-renders it with the shell's `paused` signal (the lightbox opening or closing). */
export function renderLayout<P>(Layout: ComponentType<SceneLayoutProps<P>>, list: Moment[], params: P, paused = false) {
  const onFinished = vi.fn()
  const onOpenPhoto = vi.fn()
  const world = openWorld({ moments: list })
  const tree = (p: boolean) => (
    <LazyMotion features={domMax} strict>
      <Layout world={world} params={params} paused={p} onFinished={onFinished} onOpenPhoto={onOpenPhoto} />
    </LazyMotion>
  )
  const view = render(tree(paused))
  return { ...view, onFinished, onOpenPhoto, setPaused: (p: boolean) => view.rerender(tree(p)) }
}

/** matchMedia that reports reduced motion (and nothing else). Call after installDomStubs. */
export function preferReducedMotion() {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

/** The accessible name of the focused element. */
export const focusedName = () => document.activeElement?.getAttribute('aria-label')

/** Focus `el` inside act, so the roving tab stop has followed it before the next key. */
export function focusOn(el: HTMLElement) {
  act(() => el.focus())
}
