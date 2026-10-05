import type { ReactNode } from 'react'
import { Provider } from 'react-redux'
import { LazyMotion, MotionConfig } from 'motion/react'
import { bootThemeLayers, watchSystemMode } from '../themes/layers'
import { store } from './store'

// Before the first render: the theme layers paint with the very first frame, and the mode tracks the OS for the
// lifetime of the page while the viewer has not chosen one.
bootThemeLayers()
watchSystemMode()

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <Provider store={store}>
      <MotionConfig reducedMotion="user">
        <LazyMotion features={() => import('./motionFeatures').then((m) => m.default)} strict>
          {children}
        </LazyMotion>
      </MotionConfig>
    </Provider>
  )
}
