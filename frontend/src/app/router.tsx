import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom'
import { SoundEffects } from '../components/SoundEffects/SoundEffects'
import { LoginScreen } from '../features/login/LoginScreen'
import { PrivatePage } from '../features/login/PrivatePage'
import { SessionGate } from '../features/session/SessionGate'
import { preloadWorld } from '../features/world/preload'
import { Backdrop } from './Backdrop'
import { Shell } from './Shell'

export const router = createBrowserRouter([
  {
    // Google sign-in, then (when the admin left it on) the shared question on the same screen.
    path: '/login',
    element: (
      <Backdrop>
        <SessionGate route="login">
          <LoginScreen />
        </SessionGate>
      </Backdrop>
    ),
    HydrateFallback: () => null,
  },
  {
    // Where the server sends a Google account that is not on the allowlist. Needs no session.
    path: '/private',
    element: (
      <Backdrop>
        <PrivatePage />
      </Backdrop>
    ),
    HydrateFallback: () => null,
  },
  // Old entry points: the question now lives on /login, and the "Who's here?" step is out of the flow (its code stays
  // in features/profiles until it is deleted).
  { path: '/unlock', element: <Navigate to="/login" replace /> },
  { path: '/who', element: <Navigate to="/" replace /> },
  {
    path: '/',
    element: (
      <SessionGate route="app">
        <Shell />
      </SessionGate>
    ),
    HydrateFallback: () => null,
    children: [
      {
        path: 'world/:slug',
        // world view is a separate chunk; the launcher (home) ships in the initial bundle
        lazy: async () => ({ Component: (await preloadWorld()).default }),
      },
    ],
  },
  {
    // "Play our story": same guard as the home, but a full-screen sibling of it rather than a child of Shell, so the
    // home's chrome (header, roses, particles, orbs, click bursts) is not mounted and animating underneath. Lazy chunk.
    path: '/story',
    element: (
      <SessionGate route="app">
        <SoundEffects />
        <Outlet />
      </SessionGate>
    ),
    HydrateFallback: () => null,
    children: [{ index: true, lazy: async () => ({ Component: (await import('../features/story/StoryRoute')).default }) }],
  },
  // Worlds journey, behind VITE_FEATURE_WORLDS (read inline so a build with the flag off drops the chunks). Same guard
  // and full-screen shape as /story.
  ...(import.meta.env.VITE_FEATURE_WORLDS === 'true'
    ? [
        {
          path: '/journey',
          element: (
            <SessionGate route="app">
              <SoundEffects />
              <Outlet />
            </SessionGate>
          ),
          HydrateFallback: () => null,
          children: [{ index: true, lazy: async () => ({ Component: (await import('../features/worlds/JourneyRoute')).default }) }],
        },
      ]
    : []),
  {
    // The admin's transition playground: a Google admin session like /admin (outside SessionGate), its own lazy chunk.
    // PlaygroundRoute checks the admin on the client; the server serves the route to the admin only.
    path: '/playground',
    // exact case, as on the server: /Playground is not this route (it falls to the catch-all)
    caseSensitive: true,
    lazy: async () => ({ Component: (await import('../features/playground/PlaygroundRoute')).default }),
    HydrateFallback: () => null,
  },
  // The Phase 1 dev playground's old address.
  { path: '/worlds-playground', element: <Navigate to="/playground" replace /> },
  {
    // The admin is a Google session, not a viewer session: outside SessionGate, and its own lazy chunk.
    path: '/admin/*',
    lazy: async () => ({ Component: (await import('../features/admin/AdminApp')).default }),
    HydrateFallback: () => null,
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
