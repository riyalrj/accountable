import { describe, expect, it } from 'vitest'
import { applyMove, beforeIdAt, menuMove, moveAnnouncement } from './pipelineMoves'
import type { Board, Deal, StageKey } from './types'

const today = '2026-12-08'

function deal(id: number, stage: StageKey, value: number, probability: number, close = '2027-01-15'): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: 'Org',
    contact_id: null,
    contact_name: null,
    stage,
    value,
    probability,
    close_date: close,
    position: id,
    is_late: false,
  }
}

function board(): Board {
  const cards: Record<StageKey, Deal[]> = {
    new: [deal(1, 'new', 10_000, 10), deal(2, 'new', 20_000, 10)],
    qualified: [],
    proposal: [deal(3, 'proposal', 30_000, 50), deal(4, 'proposal', 5, 50), deal(5, 'proposal', 1_000, 60)],
    negotiation: [deal(6, 'negotiation', 40_000, 75, '2026-11-30')],
    won: [deal(7, 'won', 50_000, 100, '2026-12-01')],
    lost: [],
  }
  const columns = (Object.keys(cards) as StageKey[]).map((stage) => ({
    stage,
    count: 0,
    value: 0,
    expected: 0,
    hidden: stage === 'won' ? 3 : 0,
    cards: cards[stage],
  }))
  // Start from the real totals by moving nothing.
  const start: Board = { columns, totals: { count: 0, value: 0, expected: 0 }, today }
  return applyMove(applyMove(start, 1, 'new', 2, today), 3, 'proposal', 4, today)
}

const column = (b: Board, stage: StageKey) => b.columns.find((c) => c.stage === stage)!
const ids = (b: Board, stage: StageKey) => column(b, stage).cards.map((c) => c.id)

describe('a move within a column', () => {
  it('reorders the cards and keeps the totals', () => {
    const before = board()
    const after = applyMove(before, 5, 'proposal', 3, today)
    expect(ids(after, 'proposal')).toEqual([5, 3, 4])
    expect(column(after, 'proposal').value).toBe(column(before, 'proposal').value)
    expect(after.totals).toEqual(before.totals)
    expect(ids(before, 'proposal')).toEqual([3, 4, 5]) // the old board is unchanged
  })

  it('moves to the bottom when before_id is null', () => {
    expect(ids(applyMove(board(), 3, 'proposal', null, today), 'proposal')).toEqual([4, 5, 3])
  })
})

describe('a move across columns', () => {
  it("updates both columns' counts, values and expected revenue, and the board's totals", () => {
    const before = board()
    expect(before.totals).toEqual({ count: 6, value: 101_005, expected: 48_603 })
    const after = applyMove(before, 3, 'negotiation', 6, today)
    expect(ids(after, 'negotiation')).toEqual([3, 6])
    expect(column(after, 'proposal')).toMatchObject({ count: 2, value: 1_005, expected: 603 })
    expect(column(after, 'negotiation')).toMatchObject({ count: 2, value: 70_000, expected: 52_500 })
    expect(after.totals).toEqual({ count: 6, value: 101_005, expected: 56_103 })
  })

  it("gives the deal the new stage's probability", () => {
    const after = applyMove(board(), 1, 'qualified', null, today)
    const card = column(after, 'qualified').cards[0]
    expect(card).toMatchObject({ stage: 'qualified', probability: 25, close_date: '2027-01-15' })
  })

  it('takes a deal moved to Won or Lost out of the open totals and sets today', () => {
    const before = board()
    const won = applyMove(before, 6, 'won', 7, today)
    expect(column(won, 'won').cards[0]).toMatchObject({ id: 6, probability: 100, close_date: today, is_late: false })
    expect(won.totals.count).toBe(before.totals.count - 1)
    expect(won.totals.value).toBe(before.totals.value - 40_000)
    expect(column(won, 'won').hidden).toBe(3)
    const lost = applyMove(before, 2, 'lost', null, today)
    expect(column(lost, 'lost')).toMatchObject({ count: 1, value: 20_000, expected: 0 })
  })

  it('marks a deal moved back to an open stage late when its date has passed', () => {
    const after = applyMove(board(), 7, 'negotiation', null, '2026-12-08')
    expect(column(after, 'negotiation').cards[1]).toMatchObject({ id: 7, is_late: true, probability: 75 })
  })
})

describe('before_id', () => {
  it('is right for the top, the middle and the bottom', () => {
    const list = [10, 11, 12]
    expect(beforeIdAt(list, 0)).toBe(10)
    expect(beforeIdAt(list, 1)).toBe(11)
    expect(beforeIdAt(list, 3)).toBeNull()
  })
})

describe('the actions menu', () => {
  it('moves up, down and to the top', () => {
    const b = board()
    expect(menuMove(b, 4, 'up')).toEqual({ stage: 'proposal', beforeId: 3 })
    expect(menuMove(b, 3, 'down')).toEqual({ stage: 'proposal', beforeId: 5 })
    expect(menuMove(b, 4, 'down')).toEqual({ stage: 'proposal', beforeId: null })
    expect(menuMove(b, 5, 'top')).toEqual({ stage: 'proposal', beforeId: 3 })
  })

  it('does nothing for Move up on the first card or Move down on the last', () => {
    const b = board()
    expect(menuMove(b, 3, 'up')).toBeNull()
    expect(menuMove(b, 3, 'top')).toBeNull()
    expect(menuMove(b, 5, 'down')).toBeNull()
  })

  it('moves to the top of another stage', () => {
    const b = board()
    expect(menuMove(b, 1, { stage: 'proposal' })).toEqual({ stage: 'proposal', beforeId: 3 })
    expect(menuMove(b, 1, { stage: 'qualified' })).toEqual({ stage: 'qualified', beforeId: null })
    expect(menuMove(b, 1, { stage: 'new' })).toBeNull()
  })
})

it('announces moves', () => {
  expect(moveAnnouncement('Northwind renewal', 'negotiation', 1, 5)).toBe(
    'Northwind renewal moved to Negotiation, position 2 of 5',
  )
})
