import { useGetWorldQuery } from '../../services/experienceApi'
import { useChapterLook } from '../scenes/wallpapers/chapterTheme'
import { ChapterScope } from './ChapterScope'
import { LockedTeaser } from './LockedTeaser'
import { OpenWorld } from './OpenWorld'
import styles from './World.module.scss'
import { useSceneLayer } from '../scenes/sceneLayer'

/**
 * One chapter on the stage, driven by GET /api/worlds/{slug} (the cache entry the stage preloaded). Locked -> teaser
 * with a countdown that refetches at zero. Open -> intro, layout, outro. Other failures -> retry in place. A chapter
 * with a scene theme that parses renders inside its theme scope (its wallpaper, if any, in place of the theme's
 * background, its frame over the theme's); without one it looks exactly as before, with its wallpaper and frame if set.
 * WorldRoute owns the redirect home for an unknown slug.
 */
export function ChapterView({ slug }: { slug: string }) {
  const { headingId } = useSceneLayer()
  const { data, isError, isFetching, refetch } = useGetWorldQuery(slug)
  const sceneTheme = data?.sceneTheme
  const wallpaper = data?.wallpaper
  const videos = data && !data.locked ? data.videos : undefined
  const videoParticles = data && !data.locked ? data.videoParticles : undefined
  const look = useChapterLook(sceneTheme, wallpaper, videos, data?.frame, videoParticles)

  let content
  if (data?.locked) {
    content = <LockedTeaser key={data.unlockAt} world={data} onUnlockDue={refetch} />
  } else if (data) {
    content = <OpenWorld key={data.slug} world={data} />
  } else if (isError) {
    content = (
      <div role="alert" className={styles.notice}>
        <h1 id={headingId} className={styles.noticeTitle}>
          This chapter did not load.
        </h1>
        <button type="button" className={styles.cta} onClick={() => void refetch()} disabled={isFetching}>
          {isFetching ? 'Trying…' : 'Try again'}
        </button>
      </div>
    )
  } else {
    content = (
      <div className={styles.loading} role="status">
        <h1 id={headingId} className={styles.srOnly}>
          Opening chapter
        </h1>
        <span className={styles.loadingLine} aria-hidden="true" />
      </div>
    )
  }
  return <ChapterScope look={look}>{content}</ChapterScope>
}
