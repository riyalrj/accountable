// Pure functions for the pipeline board. The board shows a move before the
// server replies (R-PIPE-3), so this repeats just enough of the server's
// rules: the new order, the stage's probability, today's date for Won and
// Lost, and the totals. The server's reply then replaces it.

import { STAGES, isOpenStage, stage as stageInfo } from './stages'
import type { Board, Column, Deal, StageKey, Totals } from './types'

/** round(sum(value * probability) / 100), as the server rounds it. */
export function expectedOf(cards: Deal[]): number {
  return Math.round(cards.reduce((sum, c) => sum + c.value * c.probability, 0) / 100)
}

function withTotals(column: Column, cards: Deal[]): Column {
  return {
    ...column,
    cards,
    count: cards.length,
    value: cards.reduce((sum, c) => sum + c.value, 0),
    expected: expectedOf(cards),
  }
}

export function boardTotals(columns: Column[]): Totals {
  const open = columns.filter((c) => isOpenStage(c.stage)).flatMap((c) => c.cards)
  return {
    count: open.length,
    value: open.reduce((sum, c) => sum + c.value, 0),
    expected: expectedOf(open),
  }
}

export function findCard(board: Board, dealId: number): { column: Column; index: number } | null {
  for (const column of board.columns) {
    const index = column.cards.findIndex((c) => c.id === dealId)
    if (index >= 0) return { column, index }
  }
  return null
}

/** Move a card above beforeId in a stage's column, or to the bottom when
 * beforeId is null. Returns a new board; the old one is left as it was. */
export function applyMove(
  board: Board,
  dealId: number,
  toStage: StageKey,
  beforeId: number | null,
  today: string,
): Board {
  const found = findCard(board, dealId)
  if (!found) return board
  const card = found.column.cards[found.index]
  let moved: Deal = card
  if (toStage !== card.stage) {
    const info = stageInfo(toStage)
    const closeDate = info.open ? card.close_date : today
    moved = {
      ...card,
      stage: toStage,
      probability: info.probability,
      close_date: closeDate,
      is_late: info.open && closeDate < today,
    }
  }
  const columns = board.columns.map((column) => {
    const touched = column.stage === card.stage || column.stage === toStage
    if (!touched) return column
    const cards = column.cards.filter((c) => c.id !== dealId)
    if (column.stage === toStage) {
      const at = beforeId === null ? -1 : cards.findIndex((c) => c.id === beforeId)
      if (at < 0) cards.push(moved)
      else cards.splice(at, 0, moved)
    }
    return withTotals(column, cards)
  })
  return { ...board, columns, totals: boardTotals(columns) }
}

/** The card to drop above, for a card placed at index in a column's list
 * (a list that no longer holds the moved card). */
export function beforeIdAt(cardIds: number[], index: number): number | null {
  return index < cardIds.length ? cardIds[index] : null
}

export type MenuAction = 'up' | 'down' | 'top' | { stage: StageKey }

/** What a card's actions menu does: the stage and before_id to send, or null
 * when there's nothing to do (Move up on the first card, and so on). A move
 * to another stage puts the card at the top of that column (plan decision). */
export function menuMove(
  board: Board,
  dealId: number,
  action: MenuAction,
): { stage: StageKey; beforeId: number | null } | null {
  const found = findCard(board, dealId)
  if (!found) return null
  const { column, index } = found
  const ids = column.cards.map((c) => c.id)
  if (action === 'up') {
    return index > 0 ? { stage: column.stage, beforeId: ids[index - 1] } : null
  }
  if (action === 'down') {
    if (index >= ids.length - 1) return null
    return { stage: column.stage, beforeId: ids[index + 2] ?? null }
  }
  if (action === 'top') {
    return index > 0 ? { stage: column.stage, beforeId: ids[0] } : null
  }
  if (action.stage === column.stage) return null
  const target = board.columns.find((c) => c.stage === action.stage)
  return { stage: action.stage, beforeId: target?.cards[0]?.id ?? null }
}

/** "Northwind renewal moved to Negotiation, position 2 of 5" */
export function moveAnnouncement(name: string, toStage: StageKey, index: number, total: number): string {
  return `${name} moved to ${stageInfo(toStage).name}, position ${index + 1} of ${total}`
}

export function stageOrder(): StageKey[] {
  return STAGES.map((s) => s.key)
}
