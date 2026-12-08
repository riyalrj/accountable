import { describe, expect, it } from 'vitest'
import {
  count,
  dayAndTime,
  formatDate,
  formatDateTime,
  fromLocalInput,
  money,
  monthLabels,
  niceTicks,
  percent,
  shortDate,
  shortMoney,
  todayIso,
} from './format'

describe('the time zone', () => {
  it('runs in America/Los_Angeles, so date shifts show up', () => {
    expect(new Date(2026, 11, 8).getTimezoneOffset()).toBe(480)
  })
})

describe('money', () => {
  it('shows whole dollars with the currency', () => {
    expect(money(45000)).toBe('$45,000')
    expect(money(0)).toBe('$0')
    expect(money(1284000)).toBe('$1,284,000')
    expect(money(501750.4)).toBe('$501,750')
  })

  it('shortens chart axes', () => {
    expect(shortMoney(250000)).toBe('$250k')
    expect(shortMoney(1200000)).toBe('$1.2M')
    expect(shortMoney(1000000)).toBe('$1M')
    expect(shortMoney(1500)).toBe('$1.5k')
    expect(shortMoney(0)).toBe('$0')
    expect(shortMoney(500)).toBe('$500')
  })

  it('counts with separators', () => {
    expect(count(2431)).toBe('2,431')
  })
})

describe('percent', () => {
  it('rounds to whole percentages', () => {
    expect(percent(0.75)).toBe('75%')
    expect(percent(0.7096)).toBe('71%')
    expect(percent(1)).toBe('100%')
  })
})

describe('dates', () => {
  it('shows a date-only value with no day shift', () => {
    expect(formatDate('2026-12-08')).toBe('Dec 8, 2026')
    expect(formatDate('2027-01-01')).toBe('Jan 1, 2027')
  })

  it('shows a UTC time in local time', () => {
    expect(formatDateTime('2026-12-08T22:30:00Z')).toBe('Dec 8, 2026, 2:30 PM')
    // 3 AM UTC on Dec 9 is still Dec 8 in Los Angeles.
    expect(formatDateTime('2026-12-09T03:00:00Z')).toBe('Dec 8, 2026, 7:00 PM')
  })

  it("gives today's local date", () => {
    expect(todayIso(new Date(2026, 11, 8, 23, 30))).toBe('2026-12-08')
  })

  it('shows a near date without the year', () => {
    expect(shortDate('2026-12-01')).toBe('Dec 1')
  })

  it('says today and yesterday for recent times', () => {
    const now = new Date(2026, 11, 8, 10, 0)
    // 5:40 PM UTC is 9:40 AM in Los Angeles.
    expect(dayAndTime('2026-12-08T17:40:00Z', now)).toBe('Today, 9:40 AM')
    // 3 AM UTC on Dec 8 is still Dec 7 in Los Angeles.
    expect(dayAndTime('2026-12-08T03:00:00Z', now)).toBe('Yesterday, 7:00 PM')
    expect(dayAndTime('2026-12-04T19:30:00Z', now)).toBe('Dec 4, 2026, 11:30 AM')
  })

  it('turns a local input value into UTC', () => {
    expect(fromLocalInput('2026-12-08T14:30')).toBe('2026-12-08T22:30:00.000Z')
  })
})

describe('month labels', () => {
  const months = [
    '2026-01',
    '2026-02',
    '2026-03',
    '2026-04',
    '2026-05',
    '2026-06',
    '2026-07',
    '2026-08',
    '2026-09',
    '2026-10',
    '2026-11',
    '2026-12',
  ]

  it('puts the year under January and the first month', () => {
    const labels = monthLabels(['2025-11', '2025-12', '2026-01', '2026-02'])
    expect(labels.map((l) => l.label)).toEqual(['Nov', 'Dec', 'Jan', 'Feb'])
    expect(labels.map((l) => l.year)).toEqual(['2025', null, '2026', null])
  })

  it('labels every month when wide', () => {
    expect(monthLabels(months).every((l) => l.show)).toBe(true)
    expect(monthLabels(months)[0].year).toBe('2026')
  })

  it('labels every other month when narrow, ending with this month', () => {
    const shown = monthLabels(months, true)
      .filter((l) => l.show)
      .map((l) => l.label)
    expect(shown).toEqual(['Feb', 'Apr', 'Jun', 'Aug', 'Oct', 'Dec'])
  })

  it('gives round axis ticks', () => {
    expect(niceTicks(242_000)).toEqual([0, 50_000, 100_000, 150_000, 200_000, 250_000])
    expect(niceTicks(3, 5, true)).toEqual([0, 1, 2, 3])
    expect(niceTicks(14, 5, true)).toEqual([0, 5, 10, 15])
    expect(niceTicks(0)).toEqual([0, 1])
  })

  it('puts the year under the first month shown when narrow', () => {
    const labels = monthLabels(months, true).filter((l) => l.show)
    expect(labels[0].year).toBe('2026')
    expect(labels.slice(1).every((l) => l.year === null)).toBe(true)
  })
})
