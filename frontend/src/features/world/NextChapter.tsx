import { useEffect, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { skipToken } from '@reduxjs/toolkit/query/react'
import { useGetWorldQuery } from '../../services/experienceApi'
import { mediaUrl } from '../../services/media'
import type { LockedWorldDetail } from '../../types/api'
import { preloadSceneLayout } from '../scenes/layouts/registry'
import { isNarrowViewport } from '../scenes/layouts/useNarrowViewport'
import { formatRemaining, useUnlockCountdown } from './useUnlockCountdown'
import styles from './World.module.scss'

const PRELOAD_PHOTOS = 3

function warmImages(ids: readonly string[]): void {
  for (const id of ids) {
    const img = new Image()
    img.decoding = 'async'
    img.src = mediaUrl(id, 'medium')
  }
}

function LockedNote({ world }: { world: LockedWorldDetail }) {
  const r = useUnlockCountdown(world.unlockAt)
  return (
    <span className={styles.nextLock} role="timer">
      {r.done ? 'Opening now' : `Opens in ${formatRemaining(r)}`}
    </span>
  )
}

/** A plain left click, which the stage turns into a transition; anything else (new tab, modifiers) is the browser's. */
const plainClick = (e: MouseEvent) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey

/**
 * "Next chapter" link. Once `active` (the outro is on screen) it fetches the next world, then warms its layout
 * chunk and first photos. A locked next world shows as a frosted teaser; the link still leads to its countdown.
 * A click carries the card's rect in the history state: the chapter stage opens effects such as the portal from it.
 */
export function NextChapter({ slug, active }: { slug: string; active: boolean }) {
  const { data } = useGetWorldQuery(active ? slug : skipToken)
  const navigate = useNavigate()
  const to = `/world/${slug}`
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!plainClick(e)) return
    e.preventDefault()
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect()
    void navigate(to, { state: { origin: { left, top, width, height } } })
  }

  useEffect(() => {
    if (!data || data.locked) return
    preloadSceneLayout(data, isNarrowViewport())
    warmImages(data.moments.slice(0, PRELOAD_PHOTOS).map((m) => m.media.mediaId))
  }, [data])

  const locked = data?.locked === true
  return (
    <Link to={to} onClick={onClick} className={styles.next} data-locked={locked || undefined}>
      <span className={styles.nextLabel}>Next chapter →</span>
      {data && <span className={styles.nextTitle}>{data.title}</span>}
      {data?.locked && <LockedNote world={data} />}
    </Link>
  )
}
