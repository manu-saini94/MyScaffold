import { useContext, useEffect, useId, useRef, type RefObject } from 'react'
import { UNSAFE_DataRouterContext, useBlocker } from 'react-router-dom'
import styles from './ChapterEditor.module.scss'

interface LeaveGuardProps {
  dirty: boolean
  /** Set just before the editor navigates on its own (after a create or a delete). */
  leaving: RefObject<boolean>
}

function NavigationPrompt({ dirty, leaving }: LeaveGuardProps) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  )
  const questionId = useId()
  const stay = useRef<HTMLButtonElement>(null)
  const blocked = blocker.state === 'blocked'
  useEffect(() => {
    if (blocked) stay.current?.focus()
  }, [blocked])

  if (blocker.state !== 'blocked') return null
  return (
    <div role="alertdialog" aria-label="Unsaved changes" aria-describedby={questionId} className={styles.prompt}>
      <p id={questionId}>This chapter has unsaved changes. Leaving now loses them.</p>
      <div className={styles.actions}>
        <button ref={stay} type="button" className={styles.primary} onClick={() => blocker.reset()}>
          Stay here
        </button>
        <button type="button" className={styles.secondary} onClick={() => blocker.proceed()}>
          Leave without saving
        </button>
      </div>
    </div>
  )
}

/**
 * Warns before unsaved edits are lost: the browser's own prompt on tab close or reload, and an in-page question on
 * in-app navigation. The latter needs a data router (the app's); under a plain router only the former applies.
 */
export function LeaveGuard({ dirty, leaving }: LeaveGuardProps) {
  const dataRouter = useContext(UNSAFE_DataRouterContext)
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  return dataRouter ? <NavigationPrompt dirty={dirty} leaving={leaving} /> : null
}
