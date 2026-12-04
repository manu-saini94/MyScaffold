import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { useThemeLayers } from '../../theme/useThemeLayers'
import type { SceneTransitionChoice } from '../../worlds/transitions/resolve'
import type { Mode } from '../../../themes/registry'
import { SceneStage } from '../SceneStage'
import { morphLayerTheme, type SceneLoad, type SceneMorph } from '../stage'
import { ChapterSample, previewTheme, type PreviewScene } from './ChapterSample'
import type { SamplePhoto } from './sampleChapter'
import styles from './Preview.module.scss'

export type PreviewView = 'both' | Mode

export interface ScenePreviewProps {
  /** What is being edited: the chapter the transition plays INTO. */
  scene: PreviewScene
  /** Where "Play transition" starts from; default the same layout without a theme (the plain look). */
  from?: PreviewScene
  photos: readonly SamplePhoto[]
  /** The chapter's own transition settings; empty ones fall back to the theme's, as in a real chapter. */
  transition?: Omit<SceneTransitionChoice, 'theme'>
  /** Names the preview for assistive tech ("Theme preview", "Chapter preview"). */
  label: string
}

const FROM = 'from'
const TO = 'to'

interface PaneProps extends Omit<ScenePreviewProps, 'label'> {
  mode: Mode
  run: { id: number; target: string }
}

/** One mode's frame: a stage of its own, so "Play transition" runs the real effect and theme morph in it. */
function Pane({ scene, from, photos, transition, mode, run }: PaneProps) {
  const prefix = `preview-${useId()}`
  const start = useMemo(() => from ?? { theme: null, layout: scene.layout, title: 'Before' }, [from, scene.layout])
  const load: SceneLoad = useCallback(
    async (key) => {
      const shown = key === TO ? scene : start
      return { title: shown.title ?? 'Our sample chapter', theme: previewTheme(shown), ...(key === TO ? transition : {}) }
    },
    [scene, start, transition],
  )
  // the pane pins its mode, so the morph does too (the stage would follow the site toggle)
  const morph: SceneMorph = useCallback((layer, a, b, _site, clock) => morphLayerTheme(layer, a, b, mode, clock), [mode])
  return (
    <div className={`${styles.frame} ${styles.site}`}>
      <div className={styles.viewport}>
        <SceneStage
          key={run.id}
          target={run.target}
          load={load}
          morph={morph}
          headingPrefix={prefix}
          render={(key) => <ChapterSample scene={key === TO ? scene : start} photos={photos} mode={mode} />}
        />
      </div>
    </div>
  )
}

/**
 * The admin's split view (docs/our-world-plan.md, Admin UI): a chapter in the chosen theme, layout and transition, in
 * light and dark side by side (or one of them), and "Play transition", which shows the starting look at once and then
 * runs the chapter's real entrance into it. Lives outside the admin so the chapter keeps its own fonts.
 */
export function ScenePreview({ label, ...props }: ScenePreviewProps) {
  const site = useThemeLayers()
  const [view, setView] = useState<PreviewView>('both')
  const [run, setRun] = useState({ id: 0, target: TO })
  const groupId = useId()

  // a replay remounts the stages on the starting scene, then moves them on to the chapter one frame later
  useEffect(() => {
    if (run.target !== FROM) return
    const frame = requestAnimationFrame(() => setRun((r) => ({ ...r, target: TO })))
    return () => cancelAnimationFrame(frame)
  }, [run])

  const modes: Mode[] = useMemo(() => (view === 'both' ? ['light', 'dark'] : [view]), [view])
  const views: [PreviewView, string][] = [
    ['both', 'Light and dark'],
    ['light', 'Light'],
    ['dark', 'Dark'],
  ]
  return (
    <section className={styles.preview} aria-label={label}>
      <div className={styles.toolbar}>
        <span id={groupId}>Show</span>
        <span role="group" aria-labelledby={groupId} className={styles.toolbar}>
          {views.map(([value, text]) => (
            <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}>
              {text}
            </button>
          ))}
        </span>
        <button type="button" className={styles.play} onClick={() => setRun((r) => ({ id: r.id + 1, target: FROM }))}>
          Play transition
        </button>
      </div>
      <div className={styles.panes} data-split={modes.length > 1 ? '' : undefined}>
        {modes.map((mode) => (
          <div key={mode}>
            <p className={styles.paneLabel}>
              {mode === 'light' ? 'Light' : 'Dark'}
              {mode === site.mode ? ' (the site is in this mode now)' : ''}
            </p>
            <Pane {...props} mode={mode} run={run} />
          </div>
        ))}
      </div>
    </section>
  )
}
