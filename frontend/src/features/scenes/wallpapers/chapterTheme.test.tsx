// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { backgroundTones } from '../theme/cssFromTheme'
import { sceneThemeSchema } from '../theme/schema'
import { useChapterLook, type ChapterLook } from './chapterTheme'
import { useVideoTonesVersion } from './videos'

const SAMPLE = sceneThemeSchema.parse(
  JSON.parse(readFileSync(resolve(process.cwd(), '../backend/src/main/resources/scenes/themes/minimal-blush.json'), 'utf8')),
)

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** Another component that colours from video tones (an admin editor, say): subscribed before the chapter changes. */
function Subscriber() {
  useVideoTonesVersion()
  return null
}

function Chapter({ id, onLook }: { id: string; onLook: (look: ChapterLook) => void }) {
  const videos = [{ id, tones: ['#000000', '#000000', '#000000'] }]
  onLook(useChapterLook({ definition: SAMPLE.definition }, `video:${id}`, videos))
  return null
}

describe('useChapterLook', () => {
  it('keeps the video tones without updating another component while rendering, then colours with them', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    let look: ChapterLook | null = null
    const tree = (id: string) => (
      <>
        <Subscriber />
        <Chapter id={id} onLook={(l) => (look = l)} />
      </>
    )
    const view = render(tree('01JD3X5W8E2R7T9Y4V6H0Q1P3A'))
    view.rerender(tree('01JD3X5W8E2R7T9Y4V6H0Q1P3B'))

    const updateDuringRender = errors.mock.calls.filter((c) => String(c[0]).includes('while rendering a different component'))
    expect(updateDuringRender).toEqual([])
    expect(backgroundTones(look!.theme!.background, 'light')).toEqual(Array(3).fill('rgba(0, 0, 0, 0.45)'))
  })
})
