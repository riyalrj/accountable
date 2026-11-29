import { act, render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTableParams } from './useTableParams'
import type { TableParams } from './useTableParams'

let params: TableParams<'status'>

function Probe() {
  params = useTableParams({ defaultSort: 'name', filters: ['status'] as const })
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
    expect([params.q, params.sort, params.order, params.page, params.filters.status]).toEqual(['', 'name', 'asc', 1, ''])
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
