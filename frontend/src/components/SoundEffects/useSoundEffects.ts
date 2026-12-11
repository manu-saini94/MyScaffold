import { useEffect } from 'react'
import { readMuted } from '../../services/music'
import type { ExperienceSounds } from '../../types/api'
import { playSound, unlockAudio } from './soundEngine'

/** What makes a sound. By element and role, so anything added later is covered; `data-sound="off"` opts a part out. */
const INTERACTIVE = [
  'a[href]',
  'button',
  'summary',
  'input[type="button"]',
  'input[type="submit"]',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="switch"]',
].join(',')

const HOVER_GAP_MS = 150

function target(from: EventTarget | null): Element | null {
  if (!(from instanceof Element)) return null
  const element = from.closest(INTERACTIVE)
  if (!element || element.closest('[data-sound="off"]')) return null
  return element.matches(':disabled, [aria-disabled="true"]') ? null : element
}

/**
 * One delegated listener pair for the page: a click sound, and a throttled hover sound on pointers that can hover.
 * The audio is unlocked by the first click, so hovering is silent until then. Capture phase: a component that stops
 * propagation still sounds.
 */
export function useSoundEffects(sounds: ExperienceSounds | undefined): void {
  const hover = sounds?.hover
  const click = sounds?.click
  const volume = sounds?.volume
  useEffect(() => {
    if (hover === undefined || click === undefined || !volume) return
    let lastHover = -Infinity
    const onClick = (e: MouseEvent) => {
      // unlock first: the click that unmutes is the user gesture the audio needs
      unlockAudio()
      if (readMuted()) return
      if (target(e.target)) playSound(click, volume)
    }
    const onOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !window.matchMedia('(hover: hover)').matches) return
      const element = target(e.target)
      // moving between an element's own children is not a new hover
      if (!element || (e.relatedTarget instanceof Node && element.contains(e.relatedTarget))) return
      const now = Date.now()
      if (now - lastHover < HOVER_GAP_MS) return
      lastHover = now
      playSound(hover, volume)
    }
    window.addEventListener('click', onClick, true)
    window.addEventListener('pointerover', onOver, true)
    return () => {
      window.removeEventListener('click', onClick, true)
      window.removeEventListener('pointerover', onOver, true)
    }
  }, [hover, click, volume])
}
