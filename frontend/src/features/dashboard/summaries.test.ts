import { describe, expect, it } from 'vitest'
import type { MonthFigures } from '../../lib/types'
import { niceTicks } from './niceTicks'
import { funnelSummary, pipelineSummary, revenueSummary, wonLostSummary } from './summaries'

const names = {
  new: 'New',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}

const months: MonthFigures[] = [
  { month: '2025-12', revenue: 40000, won: 1, lost: 1 },
  ...['01', '02', '03', '04', '05', '06', '07', '08', '09'].map((m) => ({
    month: `2026-${m}`,
    revenue: 30000,
    won: 1,
    lost: 0,
  })),
  { month: '2026-10', revenue: 76500, won: 2, lost: 0 },
  { month: '2026-11', revenue: 92000, won: 3, lost: 1 },
]

describe('chart summaries', () => {
  it('revenue by month gives the first and last months and the best one', () => {
    expect(revenueSummary(months)).toBe(
      'Revenue won by month, from $40K in Dec 2025 to $92K in Nov 2026. The best month was Nov 2026, with $92K.',
    )
  })

  it('won and lost counts the year and this month', () => {
    expect(wonLostSummary(months)).toBe(
      'Deals won and lost each month: 15 won and 2 lost over the last 12 months. This month, 3 won and 1 lost.',
    )
  })

  it('the funnel gives each stage and its share of the stage before', () => {
    expect(
      funnelSummary(
        [
          { stage: 'new', value: 1_486_000, share_of_previous: null },
          { stage: 'qualified', value: 1_152_000, share_of_previous: 78 },
          { stage: 'won', value: 548_000, share_of_previous: 48 },
        ],
        names,
      ),
    ).toBe(
      'Sales funnel for deals created in the last 12 months: New $1.5M; Qualified $1.2M, 78% of New; Won $548K, 48% of Qualified.',
    )
  })

  it('the open pipeline lists each stage', () => {
    expect(
      pipelineSummary(
        [
          { stage: 'new', count: 4, value: 66500, expected: 6650 },
          { stage: 'proposal', count: 1, value: 48000, expected: 24000 },
        ],
        names,
      ),
    ).toBe(
      'Open pipeline by stage: New 4 deals worth $66,500, $6,650 expected; Proposal 1 deal worth $48,000, $24,000 expected.',
    )
  })
})

describe('niceTicks', () => {
  it('uses round steps for the money axis', () => {
    expect(niceTicks(126500)).toEqual([0, 50000, 100000, 150000])
    expect(niceTicks(92000)).toEqual([0, 25000, 50000, 75000, 100000])
    expect(niceTicks(0)).toEqual([0, 250, 500, 750, 1000])
  })
})
