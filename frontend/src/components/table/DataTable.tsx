import { rowSortingFeature, tableFeatures, useTable, type ColumnDef } from '@tanstack/react-table'
import { useMemo, type ReactNode } from 'react'
import type { Direction } from '../../lib/tableState'
import { SortHeading } from './SortHeading'

const features = tableFeatures({ rowSortingFeature })

export interface ColumnSpec<T> {
  /** The sort key the API takes, or a plain id for columns that don't sort. */
  id: string
  header: string
  sortable?: boolean
  align?: 'right'
  /** Money and percentages in JetBrains Mono. */
  numeric?: boolean
  width?: string
  cell: (row: T) => ReactNode
}

/** A table fed by one server page: sorting, paging and filtering are done by
 * the server (TanStack Table in manual mode). Rows aren't click targets; the
 * name link and the row buttons are (spec 3.9). */
export function DataTable<T extends { id: number }>({
  caption,
  rows,
  columns,
  sort,
  dir,
  onSort,
  actions,
  busy,
}: {
  caption: string
  rows: T[]
  columns: ColumnSpec<T>[]
  sort: string
  dir: Direction
  onSort: (column: string) => void
  actions?: (row: T) => ReactNode
  busy?: boolean
}) {
  const defs = useMemo<Array<ColumnDef<typeof features, T>>>(
    () => [
      ...columns.map((spec) => ({
        id: spec.id,
        header: spec.header,
        enableSorting: Boolean(spec.sortable),
        cell: (info: { row: { original: T } }) => spec.cell(info.row.original),
        meta: spec,
      })),
      ...(actions
        ? [{ id: '__actions', header: 'Actions', cell: (info: { row: { original: T } }) => actions(info.row.original) }]
        : []),
    ] as Array<ColumnDef<typeof features, T>>,
    [columns, actions],
  )

  const table = useTable({
    features,
    columns: defs,
    data: rows,
    getRowId: (row: T) => String(row.id),
    manualSorting: true,
    enableSortingRemoval: false,
    state: { sorting: [{ id: sort, desc: dir === 'desc' }] },
    onSortingChange: () => undefined,
  })

  const specs = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns])

  // The body depends only on the rows and the columns. Memoizing it means a
  // new sort or search, which re-renders the page before the new rows arrive,
  // doesn't re-render the old rows (R-PERF-1). The pages pass stable columns
  // and actions for this.
  const body = useMemo(
    () => (
      <tbody>
        {table.getRowModel().rows.map((row) => (
          <tr key={row.id} className="group">
            {row.getAllCells().map((cell) => {
              const spec = specs.get(cell.column.id)
              const isActions = cell.column.id === '__actions'
              return (
                <td
                  key={cell.id}
                  className={`px-2 py-2.5 align-middle xl:px-3 group-hover:bg-page first:rounded-l-[10px] last:rounded-r-[10px] ${
                    spec?.align === 'right' || isActions ? 'text-right' : ''
                  } ${spec?.numeric ? 'num' : ''} ${isActions ? 'w-[88px] whitespace-nowrap' : ''}`}
                >
                  <table.FlexRender cell={cell} />
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    ),
    // table is the same object on every render; rows and defs are what change.
    [rows, defs, specs],
  )

  return (
    <div className="-mx-2 overflow-x-auto xl:-mx-3">
      <table
        className={`w-full border-separate border-spacing-0 text-sm ${busy ? '[&>tbody]:opacity-70 [&>tbody]:transition-opacity' : ''}`}
        aria-busy={busy || undefined}
      >
        <caption className="sr-only">{caption}</caption>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const spec = specs.get(header.column.id)
                const isActions = header.column.id === '__actions'
                const sorted = spec?.sortable ? (header.column.getIsSorted() as false | Direction) : false
                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={spec?.sortable ? (sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none') : undefined}
                    className={`px-2 pb-2.5 text-xs xl:px-3 font-semibold whitespace-nowrap text-ink-muted ${
                      spec?.align === 'right' || isActions ? 'text-right' : 'text-left'
                    }`}
                    style={spec?.width ? { width: spec.width } : undefined}
                  >
                    {isActions ? (
                      <span className="sr-only">Actions</span>
                    ) : spec?.sortable ? (
                      <SortHeading label={spec.header} sorted={sorted} align={spec.align} onSort={() => onSort(spec.id)} />
                    ) : (
                      spec?.header
                    )}
                  </th>
                )
              })}
            </tr>
          ))}
        </thead>
        {body}
      </table>
    </div>
  )
}
