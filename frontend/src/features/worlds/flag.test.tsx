// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Hero } from '../launcher/Hero'

// VITE_FEATURE_WORLDS gates the journey: off means no /journey and no home link. The admin playground (/playground)
// is routed either way, and the old /worlds-playground only redirects to it.

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.resetModules()
})

const hero = () =>
  render(
    <MemoryRouter>
      <Hero title="Anvi ❤ Manu" tagline={null} />
    </MemoryRouter>,
  )

async function routePaths(): Promise<(string | undefined)[]> {
  vi.resetModules()
  const { router } = await import('../../app/router')
  return router.routes.map((r) => r.path)
}

describe('VITE_FEATURE_WORLDS', () => {
  it('off: the home has no worlds link and the router has no journey, but the admin playground', async () => {
    vi.stubEnv('VITE_FEATURE_WORLDS', 'false')
    hero()
    expect(screen.queryByRole('link', { name: /enter our worlds/i })).toBeNull()
    expect(screen.getByRole('link', { name: /play our story/i })).toBeTruthy()
    const paths = await routePaths()
    expect(paths).toContain('/story')
    expect(paths).not.toContain('/journey')
    expect(paths).toEqual(expect.arrayContaining(['/playground', '/worlds-playground']))
    // matched in exact case only, like the server's admin gate: /Playground never reaches the playground
    const { router } = await import('../../app/router')
    expect(router.routes.find((r) => r.path === '/playground')?.caseSensitive).toBe(true)
  })

  it('on: one link to /journey on the home; /journey routed in dev and prod', async () => {
    vi.stubEnv('VITE_FEATURE_WORLDS', 'true')
    hero()
    expect(screen.getByRole('link', { name: /enter our worlds/i }).getAttribute('href')).toBe('/journey')

    vi.stubEnv('DEV', true)
    expect(await routePaths()).toEqual(expect.arrayContaining(['/journey', '/playground']))

    vi.stubEnv('DEV', false)
    expect(await routePaths()).toEqual(expect.arrayContaining(['/journey', '/playground']))
  })
})
