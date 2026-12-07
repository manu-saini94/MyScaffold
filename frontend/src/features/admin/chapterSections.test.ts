import { describe, expect, it } from 'vitest'
import { errorCounts, firstErrorSection, sectionOfField } from './chapterSections'
import { EMPTY_DRAFT, sameDraft } from './worldForm'

describe('chapter sections', () => {
  it('knows which section holds each field, moments included', () => {
    expect(sectionOfField('title')).toBe('basics')
    expect(sectionOfField('wallpaper')).toBe('look')
    expect(sectionOfField('musicUrl')).toBe('story')
    expect(sectionOfField('coverMediaId')).toBe('photos')
    expect(sectionOfField('moments[1].caption')).toBe('photos')
    expect(sectionOfField('unlockAt')).toBe('publish')
    expect(sectionOfField('somethingNew')).toBeNull()
  })

  it('counts errors per section and names the first one in tab order', () => {
    const errors = { unlockAt: 'a', musicUrl: 'b', introText: 'c', somethingNew: 'd' }
    expect(errorCounts(errors)).toEqual({ basics: 0, look: 0, story: 2, photos: 0, publish: 1 })
    expect(firstErrorSection(errors)).toBe('story')
    expect(firstErrorSection({})).toBeNull()
  })

  it('compares drafts field by field', () => {
    expect(sameDraft(EMPTY_DRAFT, { ...EMPTY_DRAFT })).toBe(true)
    expect(sameDraft(EMPTY_DRAFT, { ...EMPTY_DRAFT, published: false })).toBe(false)
  })
})
