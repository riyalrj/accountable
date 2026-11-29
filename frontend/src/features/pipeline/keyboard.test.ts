import { describe, expect, it } from 'vitest'
import { nextSlot } from './keyboard'

// Six columns. The numbers are the other cards in each, leaving out the one being moved.
const lengths = [3, 5, 0, 2, 4, 1]

describe('nextSlot', () => {
  it('right and left keep the place', () => {
    expect(nextSlot(lengths, { column: 0, index: 1 }, 'ArrowRight')).toEqual({ column: 1, index: 1 })
    expect(nextSlot(lengths, { column: 1, index: 1 }, 'ArrowLeft')).toEqual({ column: 0, index: 1 })
  })

  it("right and left clamp the place to the next column's length", () => {
    expect(nextSlot(lengths, { column: 1, index: 4 }, 'ArrowRight')).toEqual({ column: 2, index: 0 })
    expect(nextSlot(lengths, { column: 1, index: 4 }, 'ArrowLeft')).toEqual({ column: 0, index: 3 })
    expect(nextSlot(lengths, { column: 4, index: 4 }, 'ArrowRight')).toEqual({ column: 5, index: 1 })
  })

  it('right and left stop at the first and last columns', () => {
    expect(nextSlot(lengths, { column: 0, index: 2 }, 'ArrowLeft')).toEqual({ column: 0, index: 2 })
    expect(nextSlot(lengths, { column: 5, index: 1 }, 'ArrowRight')).toEqual({ column: 5, index: 1 })
  })

  it('up and down move one place and stop at the ends', () => {
    expect(nextSlot(lengths, { column: 1, index: 2 }, 'ArrowUp')).toEqual({ column: 1, index: 1 })
    expect(nextSlot(lengths, { column: 1, index: 2 }, 'ArrowDown')).toEqual({ column: 1, index: 3 })
    expect(nextSlot(lengths, { column: 1, index: 0 }, 'ArrowUp')).toEqual({ column: 1, index: 0 })
    // With 5 others, the bottom place is 5.
    expect(nextSlot(lengths, { column: 1, index: 5 }, 'ArrowDown')).toEqual({ column: 1, index: 5 })
    expect(nextSlot(lengths, { column: 2, index: 0 }, 'ArrowDown')).toEqual({ column: 2, index: 0 })
  })
})
