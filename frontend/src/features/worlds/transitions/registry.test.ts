// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { JOURNEY_WORLDS } from '../worlds.config'
import { portalGeometry } from './portal'
import { isTransitionId, resolveTransition, TRANSITIONS } from './registry'
import { TRANSITION_IDS, type TransitionContext } from './types'

function context(): TransitionContext {
  const container = document.createElement('div')
  const layer = (bg: string) => {
    const el = document.createElement('section')
    el.style.setProperty('--bg', bg)
    el.style.setProperty('--bg-2', bg)
    for (const part of ['paint', 'wash', 'ambient', 'content']) {
      const p = document.createElement('div')
      p.dataset.part = part
      el.appendChild(p)
    }
    container.appendChild(el)
    return el
  }
  const from = layer('#000000')
  const to = layer('#ffffff')
  document.body.appendChild(container)
  return { from, to, container, fromWorld: JOURNEY_WORLDS[0]!, toWorld: JOURNEY_WORLDS[1]!, reducedMotion: false, duration: 20 }
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('transition registry', () => {
  it.each(TRANSITION_IDS)('%s resolves to its own entry', (id) => {
    expect(isTransitionId(id)).toBe(true)
    const entry = resolveTransition(id, false)
    expect(entry).toBe(TRANSITIONS[id])
    expect(entry.id).toBe(id)
    expect(entry.duration).toBeGreaterThan(0)
  })

  it.each(TRANSITION_IDS)('%s becomes the crossfade under reduced motion', (id) => {
    expect(resolveTransition(id, true).id).toBe('crossfade')
  })

  it('falls back to the crossfade for an unknown id', () => {
    expect(isTransitionId('wormhole')).toBe(false)
    expect(resolveTransition('wormhole', false).id).toBe('crossfade')
  })

  it.each(TRANSITION_IDS)('%s settles (no Web Animations here) and leaves no extra element behind', async (id) => {
    const ctx = context()
    const before = ctx.container.childElementCount
    await expect(TRANSITIONS[id].run(ctx)).resolves.toBeUndefined()
    expect(ctx.container.childElementCount).toBe(before)
  })

  it('color-morph ends with the stage painted in the next world colours', async () => {
    const ctx = context()
    await TRANSITIONS['color-morph'].run(ctx)
    expect(ctx.container.style.getPropertyValue('--bg')).toBe('#ffffff')
  })
})

describe('portalGeometry', () => {
  const box = { left: 0, top: 0, width: 1000, height: 600 } as DOMRect

  it('opens at the centre of the clicked card, wide enough to reach the farthest corner', () => {
    const card = { left: 100, top: 500, width: 200, height: 80 } as DOMRect
    const g = portalGeometry(box, card)
    expect([g.x, g.y]).toEqual([200, 540])
    expect(g.radius).toBe(Math.ceil(Math.hypot(800, 540)))
  })

  it('opens at the centre without a card', () => {
    expect(portalGeometry(box)).toEqual({ x: 500, y: 300, radius: Math.ceil(Math.hypot(500, 300)) })
  })
})
