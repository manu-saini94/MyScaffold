import { describe, expect, it } from 'vitest'
import { resolveLayout } from '../layouts/registry'
import { SAMPLE_PHOTO_MAX, sampleMoments, sampleWorld } from './sampleChapter'

const photo = (i: number) => ({ mediaId: `01HZX00000000000000000000${i}`, width: 400, height: 300, lqip: null, dominantColor: '#a1b2c3' })

describe('sample chapter', () => {
  it('turns photos into ordered moments with placeholder text, at most twelve', () => {
    const moments = sampleMoments(Array.from({ length: 20 }, (_, i) => photo(i % 10)))
    expect(moments).toHaveLength(SAMPLE_PHOTO_MAX)
    expect(moments[0]).toMatchObject({ id: 'sample-1', sortOrder: 1, caption: 'Moment 1', happenedOn: '2024-01-06', favourite: true })
    expect(moments[1]!.happenedOn! > moments[0]!.happenedOn!).toBe(true)
    expect(moments[0]!.media).toMatchObject({ mediaId: photo(0).mediaId, width: 400, dominantColor: '#a1b2c3' })
  })

  it('keeps a chapter caption when the photo brings one', () => {
    expect(sampleMoments([{ ...photo(1), caption: 'First coffee' }])[0]!.caption).toBe('First coffee')
  })

  it('draws the given layout through the real resolver, or the default without one', () => {
    const world = sampleWorld({ photos: [photo(1)], layout: { layout: 'masonry', params: { columns: 2 } } })
    expect(world.locked).toBe(false)
    const resolved = resolveLayout(world, false)
    expect([resolved.id, resolved.source, resolved.params.columns]).toEqual(['masonry', 'scene', 2])
    expect(resolveLayout(sampleWorld({ photos: [], layout: null }), false).id).toBe('gallery-wall')
  })
})
