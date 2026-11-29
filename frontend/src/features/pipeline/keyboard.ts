// How the arrow keys move a picked-up card: by column and place, not by position on screen.

export type Slot = { column: number; index: number }
export type ArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'

export const ARROW_KEYS: readonly string[] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

/**
 * The slot a card moves to.
 *
 * lengths: how many other cards each column holds, leaving out the one being moved,
 *   so a card in a column of n others can be at places 0 to n.
 * Left and right go to the same place in the next column, clamped to its length.
 * Up and down move one place and stop at the ends.
 */
export function nextSlot(lengths: number[], slot: Slot, key: ArrowKey): Slot {
  const last = lengths.length - 1
  switch (key) {
    case 'ArrowUp':
      return { column: slot.column, index: Math.max(0, slot.index - 1) }
    case 'ArrowDown':
      return { column: slot.column, index: Math.min(lengths[slot.column], slot.index + 1) }
    case 'ArrowLeft':
    case 'ArrowRight': {
      const column = Math.min(last, Math.max(0, slot.column + (key === 'ArrowRight' ? 1 : -1)))
      if (column === slot.column) return slot
      return { column, index: Math.min(slot.index, lengths[column]) }
    }
  }
}
