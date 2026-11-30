// What a move asks the server for, how the board looks straight after a drop, and what screen
// readers hear. The server's answer always replaces the board worked out here.

import type { Card, Column, Meta, Pipeline, StageKey } from '../../lib/types'

/** The deal a card is dropped just above, or null for the bottom of the column. */
export function beforeIdFor(others: number[], index: number): number | null {
  return others[index] ?? null
}

/** Expected revenue in whole dollars: the sum of value times probability, rounded once, halves up. */
function expected(cards: Card[]): number {
  const weighted = cards.reduce((sum, card) => sum + card.value * card.probability, 0)
  return Math.floor((weighted + 50) / 100)
}

function totals(column: Column, deals: Card[]): Column {
  return {
    ...column,
    deals,
    count: deals.length,
    value: deals.reduce((sum, card) => sum + card.value, 0),
    expected: expected(deals),
  }
}

/**
 * The board straight after a card is dropped: the card in its new column and place, with the
 * new stage's probability from /api/meta, and every total worked out again.
 */
export function applyMove(board: Pipeline, dealId: number, toStage: StageKey, toIndex: number, meta: Meta): Pipeline {
  const from = board.columns.find((column) => column.deals.some((card) => card.id === dealId))
  if (!from) return board
  const card = from.deals.find((c) => c.id === dealId)!
  const stage = meta.stages.find((s) => s.key === toStage)!
  const moved: Card =
    from.stage === toStage
      ? card
      : {
          ...card,
          probability: stage.probability,
          close_date: stage.open ? card.close_date : meta.today,
          late: stage.open ? card.late : false,
        }

  const columns = board.columns.map((column) => {
    let deals = column.deals.filter((c) => c.id !== dealId)
    if (column.stage === toStage) {
      deals = [...deals.slice(0, toIndex), moved, ...deals.slice(toIndex)]
    }
    return column.stage === toStage || column.stage === from.stage ? totals(column, deals) : column
  })

  const open = new Set(meta.stages.filter((s) => s.open).map((s) => s.key))
  const openCards = columns.filter((c) => open.has(c.stage)).flatMap((c) => c.deals)
  return {
    open_value: openCards.reduce((sum, c) => sum + c.value, 0),
    open_expected: expected(openCards),
    open_count: openCards.length,
    late_count: openCards.filter((c) => c.late).length,
    columns,
  }
}

// What screen readers hear at each step.
export const pickedUpMessage = (name: string) => `Picked up ${name}`
export const movedMessage = (stage: string, place: number, of: number) => `Moved to ${stage}, place ${place} of ${of}`
export const droppedMessage = (stage: string, place: number, of: number) =>
  `Dropped in ${stage}, place ${place} of ${of}`
export const CANCELLED_MESSAGE = 'Move cancelled'
