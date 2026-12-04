import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useSceneLook } from './sceneLook'

/**
 * Portals `children` to <body>. Inside a themed chapter they are wrapped in its look (a `display: contents` element
 * carrying the scope's tokens), so they keep the theme's colours without moving out of <body>.
 */
export function ScenePortal({ children }: { children: ReactNode }) {
  const look = useSceneLook()
  const content = look ? (
    <div data-theme-scope={look['data-theme-scope']} style={{ ...look.style, display: 'contents', color: 'var(--scene-text)' }}>
      {children}
    </div>
  ) : (
    children
  )
  return createPortal(content, document.body)
}
