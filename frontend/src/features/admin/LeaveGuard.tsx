import { useContext, useEffect, useId, useRef, type RefObject } from 'react'
import { UNSAFE_DataRouterContext, useBlocker } from 'react-router-dom'
import styles from './ChapterEditor.module.scss'

interface LeaveGuardProps {
  dirty: boolean
  /** Set just before the editor navigates on its own (after a create or a delete). */
  leaving: RefObject<boolean>
  /** Something full screen (the test) hides the page, and with it the question. */
  covered: boolean
  onUncover: () => void
  /** The user chose to lose the edits. */
  onLeave: () => void
}

function NavigationPrompt({ dirty, leaving, covered, onUncover, onLeave }: LeaveGuardProps) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  )
  const questionId = useId()
  const stay = useRef<HTMLButtonElement>(null)
  const blocked = blocker.state === 'blocked'
  useEffect(() => {
    if (blocked) stay.current?.focus()
  }, [blocked])
  // Back while covered means "out of this screen": stay on the page, then uncover it (in that order, so the question
  // never flashes up between the two). A page covered while the question was already up just drops the question.
  const asked = useRef(false)
  const uncovering = useRef(false)
  useEffect(() => {
    if (blocker.state === 'blocked' && covered) {
      uncovering.current = !asked.current
      blocker.reset()
    } else if (blocker.state === 'blocked') {
      asked.current = true
    } else if (blocker.state === 'unblocked') {
      asked.current = false
      if (!uncovering.current) return
      uncovering.current = false
      onUncover()
    }
  }, [blocker, covered, onUncover])

  if (blocker.state !== 'blocked' || covered) return null
  return (
    <div role="alertdialog" aria-label="Unsaved changes" aria-describedby={questionId} className={styles.prompt}>
      <p id={questionId}>This chapter has unsaved changes. Leaving now loses them.</p>
      <div className={styles.actions}>
        <button ref={stay} type="button" className={styles.primary} onClick={() => blocker.reset()}>
          Stay here
        </button>
        <button
          type="button"
          className={styles.secondary}
          onClick={() => {
            onLeave()
            blocker.proceed()
          }}
        >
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
export function LeaveGuard(props: LeaveGuardProps) {
  const { dirty } = props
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
  return dataRouter ? <NavigationPrompt {...props} /> : null
}
