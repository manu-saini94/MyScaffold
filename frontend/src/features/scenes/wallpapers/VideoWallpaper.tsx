import { useEffect, useRef, type CSSProperties } from 'react'
import { useReducedMotion } from '../../../hooks/useReducedMotion'
import { lightEffects } from '../../worlds/transitions/play'
import { useActivity } from '../ambient/activity'
import { useSceneLayer } from '../sceneLayer'
import { useWallpaperHold } from './useWallpaperHold'
import { PLAIN_VIDEO_SHOW, posterUrl, VIDEO_SHOW, videoUrl } from './videos'
import styles from './Wallpaper.module.scss'

export interface VideoWallpaperProps {
  /** The uploaded video's id (checked: the URLs are built only from a valid id). */
  id: string
  /** Its poster alone, never the video (a preview waiting for a live slot). */
  still?: boolean
  /** A chapter without a theme: the site's fixed text colours, so a denser veil (PLAIN_VIDEO_SHOW). */
  plain?: boolean
}

/**
 * An uploaded video as the live wallpaper: muted, looping, inline, from our own origin (a plain src, never a blob: or
 * MediaSource), with its poster while it loads. It shows only the poster under reduced motion, on a phone or a slow
 * device (lightEffects, the data saver included) and as a still preview; it pauses in a hidden tab and
 * while it is the old chapter of a running transition (the shared hold); scrolling never pauses it. A soft veil of the page colour
 * always lies behind the content column, so the text reads on whatever the video shows (the contrast check counts
 * the video's tones through it).
 */
export function VideoWallpaper({ id, still = false, plain = false }: VideoWallpaperProps) {
  const ref = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const reduced = useReducedMotion()
  const running = useActivity(ref)
  const { paused } = useSceneLayer()
  const { held } = useWallpaperHold(paused)
  const posterOnly = still || reduced || lightEffects()
  const playing = !posterOnly && running && !held

  useEffect(() => {
    const v = video.current
    if (!v) return
    if (!playing) {
      v.pause()
      return
    }
    // a refused or interrupted play() (autoplay policy, a pause right after) leaves the poster showing: nothing to report
    v.play()?.catch(() => undefined)
  }, [playing])

  const style = {
    pointerEvents: 'none',
    '--wp-veil': plain ? 'var(--bg)' : 'var(--scene-bg, var(--bg))',
    '--wp-veil-strength': `${Math.round((1 - (plain ? PLAIN_VIDEO_SHOW : VIDEO_SHOW)) * 100)}%`,
  } as CSSProperties
  return (
    <div
      ref={ref}
      className={`${styles.root} ${styles.videoRoot}`}
      style={style}
      aria-hidden="true"
      data-part="wallpaper"
      data-wallpaper-video={id}
      data-still={posterOnly ? '' : undefined}
      data-paused={playing ? undefined : ''}
    >
      {posterOnly ? (
        <img className={styles.video} src={posterUrl(id)} alt="" decoding="async" />
      ) : (
        <video
          ref={video}
          className={styles.video}
          src={videoUrl(id)}
          poster={posterUrl(id)}
          muted
          autoPlay
          loop
          playsInline
          preload="metadata"
          disablePictureInPicture
          disableRemotePlayback
        />
      )}
      <div className={styles.veil} data-veil="" />
    </div>
  )
}
