import { useState } from 'react'
import type { TestOverrides } from './buildTestWorld'
import { FullScreenTest } from './FullScreenTest'
import { TryFullScreenButton } from './TryFullScreenButton'

interface BuiltInTrialProps {
  title: string
  overrides: TestOverrides
  /** A copy is being made. */
  busy: boolean
  /** Makes the editable copy: the only thing Apply does. */
  onCopy: () => void
}

/**
 * The full-screen test of a built-in theme or layout, which has no editor: nothing is copied until Apply, and Apply
 * makes the editable copy. Back and Discard both just close the test (there is no draft to lose).
 */
export function BuiltInTrial({ title, overrides, busy, onCopy }: BuiltInTrialProps) {
  const [testing, setTesting] = useState(false)
  const close = () => setTesting(false)
  return (
    <>
      <TryFullScreenButton onClick={() => setTesting(true)} />
      {testing && (
        <FullScreenTest
          title={title}
          overrides={overrides}
          applyLabel="Apply: make my copy"
          applyNote="This one is built in and read-only. Nothing is copied until you Apply, which makes your own editable copy."
          applying={busy}
          onApply={() => {
            close()
            onCopy()
          }}
          onDiscard={close}
          onBack={close}
        />
      )}
    </>
  )
}
