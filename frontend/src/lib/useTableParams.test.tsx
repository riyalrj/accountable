import { act, render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePageInRange, useTableParams } from './useTableParams'
import type { TableParams } from './useTableParams'

let params: TableParams<'status'>

// The probes hand each render's result to the tests, which read it from params.
function remember(latest: TableParams<'status'>) {
  params = latest
  return latest
}

function Probe() {
  remember(useTableParams({ defaultSort: 'name', filters: ['status'] as const }))
  return null
}

function setup(url = '/contacts') {
  const router = createMemoryRouter([{ path: '/contacts', element: <Probe /> }], { initialEntries: [url] })
  render(<RouterProvider router={router} />)
  return router
}

const search = (router: ReturnType<typeof setup>) => new URLSearchParams(router.state.location.search)

describe('useTableParams', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('reads search, sort, order, page and filters from the address', () => {
    setup('/contacts?q=maya&sort=status&order=desc&page=3&status=lead')
    expect(params.q).toBe('maya')
    expect(params.searchText).toBe('maya')
    expect(params.sort).toBe('status')
    expect(params.order).toBe('desc')
    expect(params.page).toBe(3)
    expect(params.filters.status).toBe('lead')
  })

  it('falls back to the defaults', () => {
    setup()
    expect([params.q, params.sort, params.order, params.page, params.filters.status]).toEqual([
      '',
      'name',
      'asc',
      1,
      '',
    ])
  })

  it('writes the search after a 250 ms pause, replacing the history entry', () => {
    const router = setup('/contacts?page=2')
    act(() => params.setSearchText('ma'))
    act(() => vi.advanceTimersByTime(100))
    act(() => params.setSearchText('maya'))
    act(() => vi.advanceTimersByTime(249))
    expect(search(router).get('q')).toBeNull()
    expect(params.searchText).toBe('maya')
    act(() => vi.advanceTimersByTime(1))
    expect(search(router).get('q')).toBe('maya')
    expect(params.q).toBe('maya')
    expect(router.state.historyAction).toBe('REPLACE')
    // A new search goes back to page 1.
    expect(search(router).get('page')).toBeNull()
  })

  it('sorts by a column, then reverses it, adding a history entry', () => {
    const router = setup('/contacts?page=4')
    act(() => params.setSort('status'))
    expect(search(router).get('sort')).toBe('status')
    expect(search(router).get('order')).toBe('asc')
    expect(router.state.historyAction).toBe('PUSH')
    expect(params.page).toBe(1)
    act(() => params.setSort('status'))
    expect(params.order).toBe('desc')
    act(() => params.setSort('name'))
    expect(params.order).toBe('asc')
  })

  it('pages by adding a history entry, and Back returns to the page before', async () => {
    const router = setup('/contacts?q=an')
    act(() => params.setPage(2))
    expect(search(router).get('page')).toBe('2')
    expect(router.state.historyAction).toBe('PUSH')
    await act(() => router.navigate(-1))
    expect(params.page).toBe(1)
    expect(params.q).toBe('an')
  })

  it('a new filter goes back to page 1', () => {
    const router = setup('/contacts?page=3')
    act(() => params.setFilter('status', 'customer'))
    expect(search(router).get('status')).toBe('customer')
    expect(search(router).get('page')).toBeNull()
    expect(router.state.historyAction).toBe('PUSH')
    act(() => params.setFilter('status', ''))
    expect(search(router).get('status')).toBeNull()
  })

  it('the search box follows the address when Back changes it', async () => {
    const router = setup('/contacts')
    act(() => params.setSearchText('maya'))
    act(() => vi.advanceTimersByTime(250))
    act(() => params.setPage(2))
    await act(() => router.navigate('/contacts?q=ben'))
    expect(params.searchText).toBe('ben')
  })
})

describe('usePageInRange', () => {
  type List = Parameters<typeof usePageInRange>[1]
  let listFor: (page: number) => List
  let seen: boolean[]

  function RangeProbe() {
    const table = remember(useTableParams({ defaultSort: 'name', filters: ['status'] as const }))
    seen.push(usePageInRange(table, listFor(table.page)))
    return null
  }

  function setupRange(url: string) {
    seen = []
    const router = createMemoryRouter([{ path: '/contacts', element: <RangeProbe /> }], { initialEntries: [url] })
    render(<RouterProvider router={router} />)
    return router
  }

  const rows = (count: number) => Array.from({ length: count }, (_, index) => ({ id: index + 1 }))
  const answer = (items: unknown[], total: number, isPlaceholderData = false): List => ({
    data: { items, total, page_size: 25 },
    isPlaceholderData,
  })

  it('moves back to the new last page when a page past the end comes back empty', () => {
    // 50 contacts: the 51st was on page 3 and has just been deleted.
    listFor = (page) => answer(page <= 2 ? rows(25) : [], 50)
    const router = setupRange('/contacts?page=3&status=lead')
    expect(search(router).get('page')).toBe('2')
    expect(search(router).get('status')).toBe('lead')
    // Replaced, so Back doesn't return to the empty page.
    expect(router.state.historyAction).toBe('REPLACE')
    // Past the end at first, so the table holds off saying it's empty, then in range.
    expect(seen[0]).toBe(true)
    expect(seen[seen.length - 1]).toBe(false)
  })

  it('goes back to page 1 when the whole list is empty', () => {
    listFor = () => answer([], 0)
    const router = setupRange('/contacts?page=3')
    expect(search(router).get('page')).toBeNull()
    expect(params.page).toBe(1)
    expect(seen[seen.length - 1]).toBe(false)
  })

  it("leaves the page alone while the list still shows another page's answer, and holds off the empty message", () => {
    listFor = () => answer([], 5, true)
    const router = setupRange('/contacts?page=3')
    expect(search(router).get('page')).toBe('3')
    // The empty answer belongs to another address, so the table waits rather than saying it's empty.
    expect(seen.every((value) => value === true)).toBe(true)
  })

  it('shows the rows of a page while it reloads', () => {
    listFor = () => answer(rows(25), 50, true)
    setupRange('/contacts?page=2')
    expect(seen.every((value) => value === false)).toBe(true)
  })

  it('leaves an empty first page alone', () => {
    listFor = () => answer([], 0)
    const router = setupRange('/contacts')
    expect(router.state.historyAction).toBe('POP')
    expect(seen.every((value) => value === false)).toBe(true)
  })
})
