// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, MotionGlobalConfig, domMax } from 'motion/react'
import { MemoryRouter } from 'react-router-dom'
import { PROGRESS_KEY } from '../../services/progress'
import { OpenWorld } from './OpenWorld'
import { installDomStubs, openWorld, showAll } from './test-support'

// The shell is under test, not a layout: the layout is the simple placeholder grid, which ends the chapter at its bottom.
vi.mock('../../worlds/PolaroidTable/index', async () => ({
  default: (await import('../../worlds/_placeholder/PlaceholderLayout')).PlaceholderLayout,
}))
// The viewer is faked so it only reports which slide it shows (that report is what records photo progress).
vi.mock('../../components/Lightbox/LightboxImpl', async () => {
  const { useEffect } = await import('react')
  return {
    default: function FakeViewer({ index, onView }: { index: number; onView?: (i: number) => void }) {
      useEffect(() => {
        onView?.(index)
      }, [index, onView])
      return <p>viewer at {index}</p>
    },
  }
})

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true
})
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false
})
beforeEach(() => {
  localStorage.clear()
  installDomStubs()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** Walks a viewer through a chapter: past the intro, into a photo, and to the end. */
async function walkThrough(preview: boolean) {
  render(
    <LazyMotion features={domMax} strict>
      <MemoryRouter>
        <OpenWorld world={openWorld({ nextSlug: null })} preview={preview} />
      </MemoryRouter>
    </LazyMotion>,
  )
  fireEvent.click(await screen.findByRole('button', { name: 'Continue' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Open Moment 2' }))
  await screen.findByText('viewer at 1')
  showAll()
  await screen.findByRole('region', { name: 'End of chapter' })
}

describe('OpenWorld preview (the admin full-screen test)', () => {
  it('records no viewing progress: not on the intro, not on a photo, not at the end', async () => {
    await walkThrough(true)
    expect(localStorage.getItem(PROGRESS_KEY)).toBeNull()
  })

  it('leads nowhere at the end: no next chapter, no way home', async () => {
    await walkThrough(true)
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByText(/The test ends here/)).toBeTruthy()
  })

  it('a viewer’s chapter still records its progress (the guard is only the preview)', async () => {
    await walkThrough(false)
    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? '{}')).toEqual({ 'our-firsts': 1 })
    expect(screen.getByRole('link', { name: 'Back to all chapters' })).toBeTruthy()
  })
})
