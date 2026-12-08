import { describe, expect, it } from 'vitest'
import { apiParams, changeTableState, defaults, rangeText, readTableState, writeTableState } from './tableState'

const read = (kind: 'organizations' | 'contacts' | 'deals', query: string) =>
  readTableState(kind, new URLSearchParams(query))

describe('reading the address', () => {
  it('uses the defaults when it is empty', () => {
    expect(read('organizations', '')).toEqual(defaults('organizations'))
    expect(read('deals', '')).toMatchObject({ sort: 'close_date', dir: 'desc', page: 1, size: 25 })
  })

  it('falls back to the defaults for bad values', () => {
    const state = read('contacts', 'sort=notes&dir=up&page=-2&size=10&status=vip')
    expect(state).toEqual(defaults('contacts'))
    expect(read('deals', 'stage=closed&late=yes')).toMatchObject({ stage: null, late: false })
    expect(read('organizations', 'page=2.5').page).toBe(1)
  })

  it('reads every setting', () => {
    expect(read('deals', 'q=acme&sort=value&dir=desc&page=3&size=50&stage=won&late=true')).toEqual({
      q: 'acme',
      sort: 'value',
      dir: 'desc',
      page: 3,
      size: 50,
      status: null,
      stage: 'won',
      late: true,
    })
    expect(read('contacts', 'status=customer').status).toBe('customer')
  })

  it('reads a sort with no direction as A to Z', () => {
    expect(read('deals', 'sort=name')).toMatchObject({ sort: 'name', dir: 'asc' })
  })
})

describe('writing the address', () => {
  it('goes out and comes back the same', () => {
    const state = {
      ...defaults('deals'),
      q: 'north',
      sort: 'stage',
      dir: 'asc' as const,
      page: 2,
      size: 100 as const,
      stage: 'proposal' as const,
      late: true,
    }
    expect(readTableState('deals', writeTableState('deals', state))).toEqual(state)
  })

  it('leaves the defaults out', () => {
    expect(writeTableState('organizations', defaults('organizations')).toString()).toBe('')
  })
})

describe('changes', () => {
  const start = { ...defaults('organizations'), page: 4 }

  it('go back to page 1 for a new search or filter', () => {
    expect(changeTableState(start, { type: 'search', q: 'acme' }).state.page).toBe(1)
    expect(changeTableState({ ...defaults('contacts'), page: 3 }, { type: 'status', status: 'lead' }).state.page).toBe(
      1,
    )
    expect(changeTableState({ ...defaults('deals'), page: 3 }, { type: 'late', late: true }).state.page).toBe(1)
    expect(changeTableState(start, { type: 'size', size: 50 }).state.page).toBe(1)
  })

  it('sort a new column A to Z, then reverse it', () => {
    const once = changeTableState(start, { type: 'sort', column: 'industry' }).state
    expect(once).toMatchObject({ sort: 'industry', dir: 'asc', page: 1 })
    expect(changeTableState(once, { type: 'sort', column: 'industry' }).state.dir).toBe('desc')
  })

  it('replace the history entry for typing and add one for the rest', () => {
    expect(changeTableState(start, { type: 'search', q: 'a' }).replace).toBe(true)
    expect(changeTableState(start, { type: 'sort', column: 'name' }).replace).toBe(false)
    expect(changeTableState(start, { type: 'page', page: 2 }).replace).toBe(false)
    expect(changeTableState(start, { type: 'size', size: 100 }).replace).toBe(false)
    expect(changeTableState(defaults('deals'), { type: 'stage', stage: 'won' }).replace).toBe(false)
  })
})

describe('api parameters and the range', () => {
  it('drops empty values', () => {
    expect(apiParams({ ...defaults('deals'), q: '  ' })).toMatchObject({ q: null, late: null, sort: 'close_date' })
  })

  it('shows "1-25 of 2,431"', () => {
    expect(rangeText(1, 25, 2431)).toBe('1-25 of 2,431')
    expect(rangeText(98, 25, 2431)).toBe('2,426-2,431 of 2,431')
    expect(rangeText(1, 25, 0)).toBe('0 of 0')
  })
})
