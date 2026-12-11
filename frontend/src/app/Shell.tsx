import { useEffect, type ReactNode } from 'react'
import { useLocation, useOutlet } from 'react-router-dom'
import { AnimatePresence } from 'motion/react'
import { ClickEffects } from '../components/ClickEffects/ClickEffects'
import { Particles } from '../components/Particles/Particles'
import { PetalTrail } from '../components/PetalTrail/PetalTrail'
import { SoundEffects } from '../components/SoundEffects/SoundEffects'
import { EasterEggs } from '../features/easter-eggs'
import { useGetExperienceQuery } from '../services/experienceApi'
import { RoseDecor } from '../components/Rose/RoseDecor'
import { Launcher } from '../features/launcher/Launcher'
import { useParticleKind } from '../features/theme/useParticleKind'
import { Header } from './Header'

// AnimatePresence keeps this element (and the route context baked into `children`) alive while it exits.
function Frozen({ children }: { children: ReactNode }) {
  return <>{children}</>
}

/**
 * Every chapter shares one key: moving from one chapter to the next keeps the world route mounted, and its chapter
 * stage runs the transition (features/scenes/SceneStage.tsx) instead of a remount.
 */
const outletKey = (pathname: string) => (pathname.startsWith('/world/') ? '/world' : pathname)

/** App chrome. The launcher stays mounted under the world overlay so the shared-element transition can run both ways. */
export function Shell() {
  const { kind, tone } = useParticleKind()
  const location = useLocation()
  const outlet = useOutlet()
  const nicknames = useGetExperienceQuery().data?.easterEggNicknames
  const covered = !!outlet

  // An open world covers the home: <html data-covered> pauses the home's CSS loops (global.scss), the particle loop
  // and the locked-orb countdowns stop too. All resume when the world closes.
  useEffect(() => {
    if (!covered) return
    const root = document.documentElement
    root.dataset.covered = 'true'
    return () => {
      delete root.dataset.covered
    }
  }, [covered])

  return (
    <>
      <RoseDecor />
      <Particles kind={kind} tone={tone} paused={covered} />
      <ClickEffects />
      <SoundEffects />
      <PetalTrail tone={tone} covered={covered} />
      <EasterEggs nicknames={nicknames ?? []} />
      <Header />
      <Launcher active={!covered} />
      <AnimatePresence>{outlet && <Frozen key={outletKey(location.pathname)}>{outlet}</Frozen>}</AnimatePresence>
    </>
  )
}
