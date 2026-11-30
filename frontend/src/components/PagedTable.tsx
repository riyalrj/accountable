// One page of a list as a table, with the pages below it, or a message with Retry if it didn't load.

import type { ListPage } from '../lib/types'
import { usePageInRange } from '../lib/useTableParams'
import type { TableParams } from '../lib/useTableParams'
import { DataTable } from './DataTable'
import type { TableColumn } from './DataTable'
import { Pagination } from './Pagination'
import { LoadError } from './States'

type List<T> = {
  data?: ListPage<T>
  isFetching: boolean
  isError: boolean
  isPlaceholderData: boolean
  refetch: () => unknown
}

type Props<T extends { id: number }> = {
  caption: string
  columns: TableColumn<T>[]
  list: List<T>
  table: Pick<TableParams, 'sort' | 'order' | 'setSort' | 'page' | 'setPage'>
  emptyMessage: string
  /** What the rows are, for screen readers: "deals". */
  label: string
}

export function PagedTable<T extends { id: number }>({ caption, columns, list, table, emptyMessage, label }: Props<T>) {
  const pastEnd = usePageInRange(table, list)
  const { data } = list
  if (list.isError) return <LoadError onRetry={() => list.refetch()} />
  return (
    <>
      <DataTable
        caption={caption}
        columns={columns}
        rows={data?.items ?? []}
        sort={table.sort}
        order={table.order}
        onSort={table.setSort}
        emptyMessage={emptyMessage}
        busy={(!data && list.isFetching) || pastEnd}
      />
      {data && data.total > 0 && !pastEnd && (
        <Pagination
          page={table.page}
          pageSize={data.page_size}
          total={data.total}
          onPage={table.setPage}
          label={label}
        />
      )}
    </>
  )
}
