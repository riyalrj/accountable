import { describe, expect, it } from 'vitest'
import { dealsSummary, greeting, lateText, monthTooltip, overdueText, revenueSummary } from './dashboardText'

describe('the greeting', () => {
  it('fits the time of day', () => {
    expect(greeting(0)).toBe('Good morning')
    expect(greeting(11)).toBe('Good morning')
    expect(greeting(12)).toBe('Good afternoon')
    expect(greeting(17)).toBe('Good afternoon')
    expect(greeting(18)).toBe('Good evening')
    expect(greeting(23)).toBe('Good evening')
  })
})

describe('the alerts', () => {
  it('use the singular for one', () => {
    expect(overdueText(1)).toBe('1 follow-up is overdue')
    expect(overdueText(4)).toBe('4 follow-ups are overdue')
    expect(lateText(1)).toBe('1 deal is past its close date')
    expect(lateText(4)).toBe('4 deals are past their close date')
  })
})

describe('the charts', () => {
  const months = [
    { month: '2026-11', revenue: 245000, count: 4 },
    { month: '2026-12', revenue: 96000, count: 1 },
  ]

  it('give the full figures in the tooltip, with "so far" on this month', () => {
    expect(monthTooltip(months[0], false)).toBe('Nov 2026: $245,000 from 4 deals')
    expect(monthTooltip(months[1], true)).toBe('Dec 2026 so far: $96,000 from 1 deal')
  })

  it('summarize each chart for screen readers', () => {
    expect(revenueSummary(months)).toBe(
      'Revenue won per month, Nov to Dec 2026: Nov $245,000, Dec $96,000. The last month is so far.',
    )
    expect(dealsSummary([{ month: '2025-12', revenue: 0, count: 0 }, ...months])).toBe(
      'Deals won per month, Dec 2025 to Dec 2026: Dec 0, Nov 4, Dec 1. The last month is so far.',
    )
  })
})
