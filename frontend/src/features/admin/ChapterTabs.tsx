import { useRef, type KeyboardEvent } from 'react'
import { SECTIONS, type SectionId } from './chapterSections'
import styles from './ChapterEditor.module.scss'

export const tabId = (id: SectionId) => `chapter-tab-${id}`
export const panelId = (id: SectionId) => `chapter-panel-${id}`

interface ChapterTabsProps {
  current: SectionId
  /** Problems per section, so one in a hidden section shows on its tab. */
  problems: Record<SectionId, number>
  onSelect: (id: SectionId) => void
  /** A video chapter calls its photos tab "Videos". */
  video?: boolean
}

/** The section tabs: arrow keys, Home and End move between them. */
export function ChapterTabs({ current, problems, onSelect, video = false }: ChapterTabsProps) {
  const list = useRef<HTMLDivElement>(null)

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const last = SECTIONS.length - 1
    const targets: Record<string, number> = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }
    const next = targets[event.key]
    if (next === undefined) return
    event.preventDefault()
    onSelect(SECTIONS[next]!.id)
    list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
  }

  return (
    <div ref={list} role="tablist" aria-label="Chapter sections" className={styles.tabs}>
      {SECTIONS.map((s, index) => (
        <button
          key={s.id}
          id={tabId(s.id)}
          type="button"
          role="tab"
          className={styles.tab}
          aria-selected={current === s.id}
          aria-controls={panelId(s.id)}
          tabIndex={current === s.id ? 0 : -1}
          onClick={() => onSelect(s.id)}
          onKeyDown={(e) => onKeyDown(e, index)}
        >
          {video && s.id === 'photos' ? 'Videos' : s.label}
          {problems[s.id] > 0 && (
            <span className={styles.problemBadge}>
              {' '}
              ({problems[s.id]} {problems[s.id] === 1 ? 'problem' : 'problems'})
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
