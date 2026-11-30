// Keeps a table's search, sort, order, page and filters in the address.
// Search is written 250 ms after typing stops and replaces the history entry.
// Sorting, filtering and paging add one. A new search, sort or filter goes back to page 1.

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'

export const SEARCH_DELAY_MS = 250

export type Order = 'asc' | 'desc'

type Options<F extends string> = {
  defaultSort: string
  defaultOrder?: Order
  filters?: readonly F[]
  /** Keeps two tables on one page apart, such as "contacts_" and "deals_". */
  prefix?: string
}

export type TableParams<F extends string = string> = {
  /** The search the table is showing, from the address. */
  q: string
  /** What's in the search box right now. */
  searchText: string
  setSearchText: (text: string) => void
  sort: string
  order: Order
  page: number
  filters: Record<F, string>
  setSort: (column: string) => void
  setPage: (page: number, options?: { replace?: boolean }) => void
  setFilter: (name: F, value: string) => void
}

export function useTableParams<F extends string = never>({
  defaultSort,
  defaultOrder = 'asc',
  filters: filterNames = [],
  prefix = '',
}: Options<F>): TableParams<F> {
  const [searchParams, setSearchParams] = useSearchParams()
  const name = (key: string) => `${prefix}${key}`

  const q = searchParams.get(name('q')) ?? ''
  const sortParam = searchParams.get(name('sort'))
  const sort = sortParam ?? defaultSort
  const orderParam = searchParams.get(name('order'))
  const order: Order = orderParam === 'asc' || orderParam === 'desc' ? orderParam : sortParam ? 'asc' : defaultOrder
  const page = Math.max(1, Math.floor(Number(searchParams.get(name('page')))) || 1)
  const filters = Object.fromEntries(filterNames.map((f) => [f, searchParams.get(name(f)) ?? ''])) as Record<F, string>

  const [searchText, setSearchTextState] = useState(q)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // When the address changes from outside, such as Back, the box follows it.
  useEffect(() => {
    if (timer.current === undefined) {
      setSearchTextState((current) => (current.trim() === q ? current : q))
    }
  }, [q])

  useEffect(() => () => clearTimeout(timer.current), [])

  const update = useCallback(
    (changes: Record<string, string | null>, options: { replace: boolean; resetPage?: boolean }) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(`${prefix}${key}`, value)
            else next.delete(`${prefix}${key}`)
          }
          if (options.resetPage) next.delete(`${prefix}page`)
          return next
        },
        { replace: options.replace },
      )
    },
    [prefix, setSearchParams],
  )

  const setSearchText = useCallback(
    (text: string) => {
      setSearchTextState(text)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        timer.current = undefined
        update({ q: text.trim() || null }, { replace: true, resetPage: true })
      }, SEARCH_DELAY_MS)
    },
    [update],
  )

  const setSort = useCallback(
    (column: string) => {
      const nextOrder: Order = column === sort ? (order === 'asc' ? 'desc' : 'asc') : 'asc'
      update({ sort: column, order: nextOrder }, { replace: false, resetPage: true })
    },
    [order, sort, update],
  )

  const setPage = useCallback(
    (next: number, options: { replace?: boolean } = {}) =>
      update({ page: next > 1 ? String(next) : null }, { replace: options.replace ?? false }),
    [update],
  )

  const setFilter = useCallback(
    (filter: F, value: string) => update({ [filter]: value || null }, { replace: false, resetPage: true }),
    [update],
  )

  return { q, searchText, setSearchText, sort, order, page, filters, setSort, setPage, setFilter }
}

type ListResult = {
  data?: { items: unknown[]; total: number; page_size: number }
  /** True while the list shows the last answer for another address, as TanStack Query's keepPreviousData does. */
  isPlaceholderData: boolean
}

/**
 * Keeps the table on a page that has rows. When a page past the end comes back empty, such as after
 * the last row on the last page is deleted, it moves to the new last page, replacing the history
 * entry so Back doesn't return to the empty page.
 *
 * Returns true while the table shouldn't say it's empty: until it has moved, and while the page it
 * moved to loads with the empty answer still in place.
 */
export function usePageInRange(table: Pick<TableParams, 'page' | 'setPage'>, list: ListResult): boolean {
  const { data, isPlaceholderData } = list
  const empty = data !== undefined && data.items.length === 0
  const pastEnd = !isPlaceholderData && empty && table.page > 1
  const lastPage = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1
  // Always step back, so a page that can't be reached can't hold the table here.
  const target = Math.max(1, Math.min(lastPage, table.page - 1))
  const { setPage } = table

  useEffect(() => {
    if (pastEnd) setPage(target, { replace: true })
  }, [pastEnd, target, setPage])

  // An empty answer left over from another address says nothing about this one, which is still loading.
  return pastEnd || (isPlaceholderData && empty)
}
