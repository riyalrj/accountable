import { describe, expect, it } from 'vitest'
import { META } from '../../test/helpers'
import type { Card, Column, Pipeline, StageKey } from '../../lib/types'
import {
  applyMove,
  beforeIdFor,
  CANCELLED_MESSAGE,
  droppedMessage,
  movedMessage,
  pickedUpMessage,
} from './movePlan'

function card(id: number, value: number, probability: number, late = false): Card {
  return {
    id,
    name: `Deal ${id}`,
    organization: { id: 1, name: 'Halden Foods' },
    contact: null,
    value,
    probability,
    close_date: late ? '2026-11-20' : '2026-12-20',
    late,
  }
}

function column(stage: StageKey, deals: Card[], expected: number): Column {
  return {
    stage,
    count: deals.length,
    value: deals.reduce((s, d) => s + d.value, 0),
    expected,
    closed_window_days: stage === 'won' || stage === 'lost' ? 90 : null,
    deals,
  }
}

function board(): Pipeline {
  return {
    open_value: 70000,
    open_expected: 23500,
    open_count: 4,
    late_count: 1,
    columns: [
      column('new', [card(1, 10000, 10)], 1000),
      column('qualified', [card(2, 20000, 25, true), card(3, 10000, 25)], 7500),
      column('proposal', [card(4, 30000, 50)], 15000),
      column('negotiation', [], 0),
      column('won', [card(5, 5000, 100)], 5000),
      column('lost', [], 0),
    ],
  }
}

describe('beforeIdFor', () => {
  const others = [11, 12, 13]
  it('works out the deal to drop above', () => {
    expect(beforeIdFor(others, 0)).toBe(11) // top
    expect(beforeIdFor(others, 2)).toBe(13) // middle
    expect(beforeIdFor(others, 3)).toBeNull() // bottom
    expect(beforeIdFor([], 0)).toBeNull() // empty column
  })
})

describe('applyMove', () => {
  it("moves the card and takes the new stage's probability from meta", () => {
    const after = applyMove(board(), 3, 'proposal', 0, META)
    const proposal = after.columns.find((c) => c.stage === 'proposal')!
    expect(proposal.deals.map((d) => d.id)).toEqual([3, 4])
    expect(proposal.deals[0].probability).toBe(50)
    expect([proposal.count, proposal.value, proposal.expected]).toEqual([2, 40000, 20000])
    const qualified = after.columns.find((c) => c.stage === 'qualified')!
    expect([qualified.count, qualified.value, qualified.expected]).toEqual([1, 20000, 5000])
    expect([after.open_value, after.open_count, after.open_expected]).toEqual([70000, 4, 26000])
  })

  it('counts a card moved to Won at 100%, outside the open totals', () => {
    const after = applyMove(board(), 2, 'won', 1, META)
    const won = after.columns.find((c) => c.stage === 'won')!
    expect(won.deals.map((d) => d.id)).toEqual([5, 2])
    expect(won.deals[1]).toMatchObject({ probability: 100, late: false, close_date: '2026-11-29' })
    expect([won.count, won.value, won.expected]).toEqual([2, 25000, 25000])
    expect(after.open_value).toBe(50000)
    expect(after.open_count).toBe(3)
    expect(after.late_count).toBe(0)
    expect(after.open_expected).toBe(1000 + 2500 + 15000)
  })

  it('moves within a column without changing the totals', () => {
    const after = applyMove(board(), 3, 'qualified', 0, META)
    const qualified = after.columns.find((c) => c.stage === 'qualified')!
    expect(qualified.deals.map((d) => d.id)).toEqual([3, 2])
    expect(qualified.expected).toBe(7500)
    expect(after.open_expected).toBe(board().open_expected)
  })

  it('drops into an empty column', () => {
    const after = applyMove(board(), 1, 'negotiation', 0, META)
    const negotiation = after.columns.find((c) => c.stage === 'negotiation')!
    expect(negotiation.deals.map((d) => d.id)).toEqual([1])
    expect(negotiation.expected).toBe(7500)
    expect(after.columns.find((c) => c.stage === 'new')!.count).toBe(0)
  })
})

describe('messages', () => {
  it('read in plain words', () => {
    expect(pickedUpMessage('Halden renewal')).toBe('Picked up Halden renewal')
    expect(movedMessage('Negotiation', 2, 5)).toBe('Moved to Negotiation, place 2 of 5')
    expect(droppedMessage('Negotiation', 2, 5)).toBe('Dropped in Negotiation, place 2 of 5')
    expect(CANCELLED_MESSAGE).toBe('Move cancelled')
  })
})
