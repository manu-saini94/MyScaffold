// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import type { World } from '../../types/world'
import { useChapterSection } from './useChapterSection'

afterEach(() => cleanup())

const world = (slug: string, kind?: 'PHOTO' | 'VIDEO') => ({ id: slug, slug, kind }) as World

const BOTH = [world('trip', 'PHOTO'), world('films', 'VIDEO'), world('home')]

const at = (path: string, worlds: World[]) =>
  renderHook(() => useChapterSection(worlds), {
    wrapper: ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>,
  })

describe('useChapterSection', () => {
  it('shows photo chapters first and switches to the videos', () => {
    const { result } = at('/', BOTH)
    expect(result.current.choice).toBe(true)
    expect(result.current.shown.map((w) => w.slug)).toEqual(['trip', 'home'])
    act(() => result.current.pick('VIDEO'))
    expect(result.current.shown.map((w) => w.slug)).toEqual(['films'])
  })

  it('takes the section of the chapter a link opens', () => {
    const { result } = at('/world/films', BOTH)
    expect(result.current.section).toBe('VIDEO')
  })

  it('offers no choice when every chapter is of one kind', () => {
    const { result } = at('/', [world('films', 'VIDEO')])
    expect(result.current.choice).toBe(false)
    expect(result.current.section).toBe('VIDEO')
    expect(result.current.shown).toHaveLength(1)
  })
})
