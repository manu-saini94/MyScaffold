import { describe, expect, it } from 'vitest'
import { createSlotPool } from './liveSlots'

describe('live slot pool', () => {
  it('grants up to the cap at once, queues the rest, and hands a freed slot to the longest waiting', () => {
    const pool = createSlotPool(2)
    const granted: string[] = []
    const a = pool.request(() => granted.push('a'))
    pool.request(() => granted.push('b'))
    const c = pool.request(() => granted.push('c'))
    pool.request(() => granted.push('d'))
    expect(granted).toEqual(['a', 'b'])
    expect(pool.live()).toBe(2)

    a()
    expect(granted).toEqual(['a', 'b', 'c'])
    // a waiting request that gives up never gets a slot later
    c()
    expect(granted).toEqual(['a', 'b', 'c', 'd'])
    expect(pool.live()).toBe(2)
  })

  it('releasing twice frees one slot only', () => {
    const pool = createSlotPool(1)
    const release = pool.request(() => undefined)
    release()
    release()
    expect(pool.live()).toBe(0)
    let second = false
    pool.request(() => (second = true))
    pool.request(() => undefined)
    expect([second, pool.live()]).toEqual([true, 1])
  })
})
