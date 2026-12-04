import { afterEach, describe, expect, it } from 'vitest'
import { moment } from '../../../world/test-support'
import type { Moment } from '../../../../types/api'
import { groupByPeriod } from './groups'
import { momentDay } from './layoutKit'

const TZ = process.env.TZ
afterEach(() => {
  process.env.TZ = TZ
})

const at = (happenedOn: string | null, takenAt: string | null): Moment => {
  const base = moment(1)
  return { ...base, happenedOn, media: { ...base.media, takenAt } }
}

describe("a moment's day", () => {
  it("reads the photo's takenAt (an instant) in the viewer's own time zone", () => {
    process.env.TZ = 'Asia/Kolkata'
    // 00:30 on 3 February in India is still 2 February in UTC
    expect(momentDay(at(null, '2024-02-02T19:00:00Z'))).toBe('2024-02-03')
    process.env.TZ = 'America/New_York'
    expect(momentDay(at(null, '2024-02-03T03:00:00Z'))).toBe('2024-02-02')
  })

  it('takes happenedOn (a calendar date) as written, in any time zone', () => {
    process.env.TZ = 'Asia/Kolkata'
    expect(momentDay(at('2024-02-02', '2024-02-02T19:00:00Z'))).toBe('2024-02-02')
    process.env.TZ = 'Pacific/Honolulu'
    expect(momentDay(at('2024-02-02', null))).toBe('2024-02-02')
  })

  it('no date, or one that cannot be read, is no day', () => {
    expect(momentDay(at(null, null))).toBeNull()
    expect(momentDay(at(null, 'not a date'))).toBeNull()
  })

  it('the timeline groups by the same local day: a photo late on 31 January UTC is February in India', () => {
    process.env.TZ = 'Asia/Kolkata'
    const groups = groupByPeriod([at(null, '2024-01-31T20:00:00Z')], 'month', 'en-GB')
    expect(groups.map((g) => g.label)).toEqual(['February 2024'])
  })
})
