import { useRef, useState, type KeyboardEvent } from 'react'
import { experienceApi } from '../../services/experienceApi'
import { useThemeLayers } from '../theme/useThemeLayers'
import type { AmbientId } from './ambient/registry'
import { usePaletteRef } from './WorldScene'
import type { JourneyWorld } from './worlds.config'
import styles from './Worlds.module.scss'

const GLYPH: Readonly<Record<AmbientId, string>> = { starfield: '✦', petals: '❀', fireflies: '✧', merged: '✶', none: '•' }

interface CardProps {
  world: JourneyWorld
  current: boolean
  focusable: boolean
  disabled: boolean
  onSelect: (world: JourneyWorld, origin: DOMRect) => void
  onFocusCard: () => void
  register: (el: HTMLButtonElement | null) => void
}

function Card({ world, current, focusable, disabled, onSelect, onFocusCard, register }: CardProps) {
  const { mode } = useThemeLayers()
  const paletteRef = usePaletteRef(world, mode)
  const prefetch = experienceApi.usePrefetch('getWorld')
  const warm = () => {
    if (world.source) prefetch(world.source)
  }
  return (
    <li className={styles.cardItem}>
      <button
        ref={(el) => {
          paletteRef.current = el
          register(el)
        }}
        type="button"
        className={styles.card}
        data-world={world.id}
        aria-current={current ? 'true' : undefined}
        aria-disabled={disabled || undefined}
        tabIndex={focusable ? 0 : -1}
        onPointerEnter={warm}
        onFocus={() => {
          warm()
          onFocusCard()
        }}
        onClick={(e) => {
          if (!disabled && !current) onSelect(world, e.currentTarget.getBoundingClientRect())
        }}
      >
        <span className={styles.cardGlyph} aria-hidden="true">
          {GLYPH[world.ambient]}
        </span>
        <span className={styles.cardTitle}>{world.title}</span>
        {world.subtitle && <span className={styles.cardSubtitle}>{world.subtitle}</span>}
      </button>
    </li>
  )
}

interface WorldCardRowProps {
  worlds: readonly JourneyWorld[]
  currentId: string
  /** Ignore picks while a transition runs. */
  disabled?: boolean
  onSelect: (world: JourneyWorld, origin: DOMRect) => void
}

const STEP: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

/**
 * Netflix-style row of world cards. One tab stop (roving tabindex): arrows move between cards, Home/End jump, Enter or
 * Space opens. Hovering or focusing a card prefetches its world's data. Scrolls (and swipes) sideways on its own.
 */
export function WorldCardRow({ worlds, currentId, disabled = false, onSelect }: WorldCardRowProps) {
  const indexOf = (id: string) => Math.max(0, worlds.findIndex((w) => w.id === id))
  const [focusIndex, setFocusIndex] = useState(() => indexOf(currentId))
  const [shownId, setShownId] = useState(currentId)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  // the tab stop follows the world on screen (adjust-state-during-render: no extra commit)
  if (shownId !== currentId) {
    setShownId(currentId)
    setFocusIndex(indexOf(currentId))
  }

  const move = (index: number) => {
    const i = (index + worlds.length) % worlds.length
    setFocusIndex(i)
    const el = buttons.current[i]
    el?.focus()
    el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const step = STEP[e.key]
    let target: number | null = step ? focusIndex + step : null
    if (e.key === 'Home') target = 0
    if (e.key === 'End') target = worlds.length - 1
    if (target === null) return
    e.preventDefault()
    e.stopPropagation() // the journey's own arrows (next/previous world) must not fire as well
    move(target)
  }

  return (
    <nav className={styles.row} aria-label="Worlds">
      <ul className={styles.cards} role="list" onKeyDown={onKeyDown}>
        {worlds.map((world, i) => (
          <Card
            key={world.id}
            world={world}
            current={world.id === currentId}
            focusable={i === focusIndex}
            disabled={disabled}
            onSelect={onSelect}
            onFocusCard={() => setFocusIndex(i)}
            register={(el) => {
              buttons.current[i] = el
            }}
          />
        ))}
      </ul>
    </nav>
  )
}
