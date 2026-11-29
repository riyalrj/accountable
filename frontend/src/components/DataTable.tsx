// A table whose sorting and paging are done by the server. TanStack Table supplies the
// header and row models; the markup, styles and accessibility are ours.

import { createColumnHelper, rowSortingFeature, tableFeatures, useTable } from '@tanstack/react-table'
import type { SortingState } from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import type { Order } from '../lib/useTableParams'
import { EmptyState } from './States'

export type TableColumn<T> = {
  id: string
  header: string
  cell: (row: T) => ReactNode
  /** Money, counts and percentages are right-aligned in a fixed-width font. */
  numeric?: boolean
  sortable?: boolean
  className?: string
}

type Props<T extends { id: number }> = {
  caption: string
  columns: TableColumn<T>[]
  rows: T[]
  sort: string
  order: Order
  onSort: (column: string) => void
  /** Shown when there are no rows, such as "No deals match 'acme'." */
  emptyMessage: string
  busy?: boolean
}

const features = tableFeatures({ rowSortingFeature })

export function DataTable<T extends { id: number }>({
  caption,
  columns,
  rows,
  sort,
  order,
  onSort,
  emptyMessage,
  busy = false,
}: Props<T>) {
  const byId = useMemo(() => new Map(columns.map((column) => [column.id, column])), [columns])
  const definitions = useMemo(() => {
    const helper = createColumnHelper<typeof features, T>()
    return columns.map((column) =>
      helper.display({
        id: column.id,
        header: column.header,
        cell: (info) => column.cell(info.row.original),
        enableSorting: column.sortable ?? false,
      }),
    )
  }, [columns])
  const sorting: SortingState = useMemo(() => [{ id: sort, desc: order === 'desc' }], [sort, order])

  const table = useTable({
    features,
    columns: definitions,
    data: rows,
    state: { sorting },
    onSortingChange: () => {},
    manualSorting: true,
    getRowId: (row) => String(row.id),
  })

  return (
    <div className="overflow-x-auto" aria-busy={busy}>
      <table data-table={caption} className="w-full border-separate border-spacing-0 text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const column = byId.get(header.column.id)!
                const direction = header.column.getIsSorted()
                const ariaSort = !column.sortable
                  ? undefined
                  : direction === 'asc'
                    ? 'ascending'
                    : direction === 'desc'
                      ? 'descending'
                      : 'none'
                const Icon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ArrowUpDown
                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={ariaSort}
                    className={`px-3 pb-2 text-small font-medium whitespace-nowrap text-ink-muted ${
                      column.numeric ? 'text-right' : ''
                    } ${column.className ?? ''}`}
                  >
                    {column.sortable ? (
                      <button
                        type="button"
                        onClick={() => onSort(column.id)}
                        className={`inline-flex items-center gap-1 rounded hover:text-ink ${direction ? 'text-ink' : ''} ${
                          column.numeric ? 'flex-row-reverse' : ''
                        }`}
                      >
                        {column.header}
                        <Icon aria-hidden="true" className={`size-3.5 ${direction ? '' : 'opacity-50'}`} />
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                )
              })}
            </tr>
          ))}
        </thead>
        <tbody className="rows">
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              {row.getAllCells().map((cell) => {
                const column = byId.get(cell.column.id)!
                return (
                  <td
                    key={cell.id}
                    className={`px-3 py-2.5 align-middle ${column.numeric ? 'num text-right whitespace-nowrap' : ''} ${
                      column.className ?? ''
                    }`}
                  >
                    <table.FlexRender cell={cell} />
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && !busy && <EmptyState>{emptyMessage}</EmptyState>}
    </div>
  )
}

/** "No deals match 'acme'." or "No deals yet." */
export function emptyMessage(plural: string, q: string, filtered = false): string {
  if (q) return `No ${plural} match '${q}'.`
  if (filtered) return `No ${plural} match these filters.`
  return `No ${plural} yet.`
}
