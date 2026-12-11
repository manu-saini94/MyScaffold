import { useState, type ReactNode } from 'react'
import { legacyLayoutFor, REGISTERED_LAYOUT_IDS } from '../scenes/layouts/registry'
import type { ApiLayout } from '../../types/api'
import { mediaUrl } from '../../services/media'
import { useThemeLayers } from '../theme/useThemeLayers'
import { NO_FRAME, WALLPAPERS } from '../scenes/wallpapers/catalog'
import { FramePicker } from '../scenes/wallpapers/FramePicker'
import { ChapterPreview } from './ChapterPreview'
import { LayoutThumb } from './LayoutThumb'
import { MediaGrid, PickTile } from './MediaGrid'
import { MusicPicker } from './MusicPicker'
import { ScenePickers } from './ScenePickers'
import { Field } from './ui'
import { AdminWallpaperPicker, useAdminVideos, wallpaperLabel } from './VideoWallpapers'
import { LAYOUTS, slugify, type WorldDraft } from './worldForm'
import admin from './Admin.module.scss'
import styles from './ChapterEditor.module.scss'

export interface SectionProps {
  draft: WorldDraft
  errors: Record<string, string>
  set: <K extends keyof WorldDraft>(key: K, value: WorldDraft[K]) => void
}

interface BasicsProps extends SectionProps {
  slugFollowsTitle: boolean
  onSlugTyped: () => void
}

export function BasicsSection({ draft, errors, set, slugFollowsTitle, onSlugTyped }: BasicsProps) {
  const text = (key: 'title' | 'subtitle' | 'tagline', label: string) => (
    <Field label={label} error={errors[key]}>
      {(p) => (
        <input
          {...p}
          type="text"
          value={draft[key]}
          onChange={(e) => {
            set(key, e.target.value)
            if (key === 'title' && slugFollowsTitle) set('slug', slugify(e.target.value))
          }}
        />
      )}
    </Field>
  )
  return (
    <div className={admin.formGrid}>
      {text('title', 'Title')}
      <Field label="Slug" error={errors.slug} hint="Used in the address: /world/your-slug">
        {(p) => (
          <input
            {...p}
            type="text"
            value={draft.slug}
            onChange={(e) => {
              onSlugTyped()
              set('slug', e.target.value)
            }}
          />
        )}
      </Field>
      {text('subtitle', 'Subtitle')}
      {text('tagline', 'Tagline')}
    </div>
  )
}

/** The older built-in layout choice, with a drawing of the picked one. A scene layout owns it while set. */
function LegacyLayout({ draft, errors, set }: SectionProps) {
  const layout = LAYOUTS.find((l) => l.value === draft.layout)
  return (
    <>
      <Field
        label="Layout"
        error={errors.layout}
        hint={draft.layoutId ? 'Set by the scene layout below. Pick "None" there to choose here.' : undefined}
      >
        {(p) => (
          // a scene layout owns this field while it is set, so the two can never disagree
          <select {...p} value={draft.layout} disabled={draft.layoutId !== ''} onChange={(e) => set('layout', e.target.value as ApiLayout)}>
            {LAYOUTS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className={styles.layoutNote}>
        <LayoutThumb kind={REGISTERED_LAYOUT_IDS.find((id) => legacyLayoutFor(id) === draft.layout)} />
        <p className={admin.muted} aria-live="polite" data-testid="layout-preview">
          <strong>{layout?.label}:</strong> {layout?.blurb}
        </p>
      </div>
    </>
  )
}

const frameName = (frame: WorldDraft['frame']): string =>
  frame === '' ? "the theme's" : frame === NO_FRAME ? 'no frame' : WALLPAPERS[frame].label

export function LookSection({ draft, errors, set, worldId }: SectionProps & { worldId?: string }) {
  const [previewing, setPreviewing] = useState(false)
  const [pickingWallpaper, setPickingWallpaper] = useState(false)
  const [pickingFrame, setPickingFrame] = useState(false)
  const { mode } = useThemeLayers()
  // the uploaded videos' tones reach the chapter preview's colours too
  const videos = useAdminVideos()
  return (
    <div className={admin.formGrid}>
      <LegacyLayout draft={draft} errors={errors} set={set} />
      <ScenePickers draft={draft} errors={errors} set={set} />
      <details className={`${admin.picker} ${admin.wide}`} onToggle={(e) => setPickingWallpaper(e.currentTarget.open)}>
        <summary>
          Wallpaper: {wallpaperLabel(draft.wallpaper, videos)}
          <span className={admin.muted}> (in place of the theme's background; it works without a theme too)</span>
        </summary>
        {pickingWallpaper && (
          <AdminWallpaperPicker
            label="Wallpaper"
            mode={mode}
            value={draft.wallpaper}
            noneLabel="None: the theme's background"
            onChange={(id) => set('wallpaper', id)}
          />
        )}
      </details>
      {/* outside the picker, so a refusal shows even while it is closed */}
      {errors.wallpaper && (
        <p className={`${admin.fieldError} ${admin.wide}`} role="alert">
          {errors.wallpaper}
        </p>
      )}
      <details className={`${admin.picker} ${admin.wide}`} onToggle={(e) => setPickingFrame(e.currentTarget.open)}>
        <summary>
          Frame: {frameName(draft.frame)}
          <span className={admin.muted}> (a drawn border on all four edges, over the background)</span>
        </summary>
        {pickingFrame && (
          <FramePicker
            label="Frame"
            mode={mode}
            value={draft.frame}
            noneLabel="The theme's frame, if any"
            offLabel="No frame"
            onChange={(id) => set('frame', id)}
          />
        )}
      </details>
      {errors.frame && (
        <p className={`${admin.fieldError} ${admin.wide}`} role="alert">
          {errors.frame}
        </p>
      )}
      <Field label="Particles over a video wallpaper" error={errors.videoParticles} hint="Not drawn on phones or with reduced motion.">
        {(p) => (
          <select {...p} value={draft.videoParticles} onChange={(e) => set('videoParticles', e.target.value as WorldDraft['videoParticles'])}>
            <option value="">As the theme says</option>
            <option value="on">On</option>
            <option value="off">Off</option>
          </select>
        )}
      </Field>
      <Field label="Accent colour" error={errors.themeAccent} hint="Hex like #b3122f. Empty uses the theme colour.">
        {(p) => (
          <span className={admin.row}>
            <input {...p} type="text" value={draft.themeAccent} onChange={(e) => set('themeAccent', e.target.value)} />
            <input
              type="color"
              className={styles.colour}
              aria-label="Pick accent colour"
              value={/^#[0-9a-fA-F]{6}$/.test(draft.themeAccent) ? draft.themeAccent : '#b3122f'}
              onChange={(e) => set('themeAccent', e.target.value)}
            />
          </span>
        )}
      </Field>
      <details className={`${admin.picker} ${admin.wide}`} onToggle={(e) => setPreviewing(e.currentTarget.open)}>
        <summary>Preview this chapter</summary>
        {previewing && <ChapterPreview worldId={worldId} draft={draft} />}
      </details>
    </div>
  )
}

export function StorySection({ draft, errors, set }: SectionProps) {
  return (
    <div className={admin.formGrid}>
      <Field label="Intro text" error={errors.introText} className={admin.wide}>
        {(p) => <textarea {...p} value={draft.introText} onChange={(e) => set('introText', e.target.value)} />}
      </Field>
      <Field label="Outro text" error={errors.outroText} className={admin.wide}>
        {(p) => <textarea {...p} value={draft.outroText} onChange={(e) => set('outroText', e.target.value)} />}
      </Field>
      <MusicPicker value={draft.musicUrl} error={errors.musicUrl} onChange={(url) => set('musicUrl', url)} />
    </div>
  )
}

interface CoverProps extends SectionProps {
  /** A video chapter falls back to its clips' posters rather than its first photo. */
  video?: boolean
}

export function CoverSection({ draft, errors, set, video = false }: CoverProps) {
  const [picking, setPicking] = useState(false)
  return (
    <div className={`${admin.field} ${styles.library}`}>
      <span id="cover-label">Cover photo</span>
      <div className={admin.row}>
        {draft.coverMediaId ? (
          <img className={styles.photo} src={mediaUrl(draft.coverMediaId, 'thumb')} alt="Current cover" width={80} height={80} />
        ) : (
          <span className={admin.muted}>{video ? "No cover (the videos' posters are used)." : 'No cover (the first photo is used).'}</span>
        )}
        <button type="button" className={admin.btnGhost} aria-expanded={picking} aria-describedby="cover-label" onClick={() => setPicking(!picking)}>
          {picking ? 'Close library' : 'Choose cover'}
        </button>
        {draft.coverMediaId && (
          <button type="button" className={admin.btnGhost} onClick={() => set('coverMediaId', '')}>
            Remove cover
          </button>
        )}
      </div>
      {errors.coverMediaId && <span className={admin.fieldError}>{errors.coverMediaId}</span>}
      {picking && (
        <MediaGrid
          renderItem={(m) => (
            <PickTile
              media={m}
              selected={draft.coverMediaId === m.id}
              onPick={(picked) => {
                set('coverMediaId', picked.id)
                setPicking(false)
              }}
            />
          )}
        />
      )}
    </div>
  )
}

/** Publishing choices; `danger` (deleting) sits at the bottom, well away from the save bar's button. */
export function PublishSection({ draft, errors, set, danger }: SectionProps & { danger?: ReactNode }) {
  return (
    <>
      <label className={styles.check}>
        <input type="checkbox" checked={draft.published} onChange={(e) => set('published', e.target.checked)} />
        Published (visible to Anvi)
      </label>
      {errors.published && <span className={admin.fieldError}>{errors.published}</span>}
      <Field label="Unlocks at" error={errors.unlockAt} hint="Empty means always open. Your local time.">
        {(p) => <input {...p} type="datetime-local" value={draft.unlockAt} onChange={(e) => set('unlockAt', e.target.value)} />}
      </Field>
      {danger}
    </>
  )
}
