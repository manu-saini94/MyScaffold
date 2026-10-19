// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Hero } from '../launcher/Hero'

// VITE_FEATURE_WORLDS gates the journey: off means no /journey, no playground and no home link.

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
  it('off: the home has no worlds link and the router has no journey or playground', async () => {
    vi.stubEnv('VITE_FEATURE_WORLDS', 'false')
    hero()
    expect(screen.queryByRole('link', { name: /enter our worlds/i })).toBeNull()
    expect(screen.getByRole('link', { name: /play our story/i })).toBeTruthy()
    const paths = await routePaths()
    expect(paths).toContain('/story')
    expect(paths).not.toContain('/journey')
    expect(paths).not.toContain('/worlds-playground')
  })

  it('on: one link to /journey on the home; /journey routed, the playground only in dev', async () => {
    vi.stubEnv('VITE_FEATURE_WORLDS', 'true')
    hero()
    expect(screen.getByRole('link', { name: /enter our worlds/i }).getAttribute('href')).toBe('/journey')

    vi.stubEnv('DEV', true)
    expect(await routePaths()).toEqual(expect.arrayContaining(['/journey', '/worlds-playground']))

    vi.stubEnv('DEV', false)
    const prod = await routePaths()
    expect(prod).toContain('/journey')
    expect(prod).not.toContain('/worlds-playground')
  })
})
