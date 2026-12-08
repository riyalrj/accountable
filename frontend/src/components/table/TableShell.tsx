import type { ReactNode } from 'react'
import { Band, PageTitle } from '../layout/Band'
import { DataTable, type ColumnSpec } from './DataTable'
import { EmptyResults, resultText } from './EmptyResults'
import { Pager } from './Pager'
import { SearchBox } from './SearchBox'
import type { TableChange, TableState } from '../../lib/tableState'

/** A table page: the band, the toolbar, the table and the pager. */
export function TableShell<T extends { id: number }>({
  title,
  singular,
  plural,
  newButton,
  searchPlaceholder,
  filters,
  filtered,
  onClearFilters,
  state,
  change,
  rows,
  total,
  loading,
  fetching,
  error,
  columns,
  actions,
}: {
  title: string
  singular: string
  plural: string
  newButton: ReactNode
  searchPlaceholder: string
  filters?: ReactNode
  filtered: boolean
  onClearFilters: () => void
  state: TableState
  change: (change: TableChange) => void
  rows: T[]
  total: number
  loading: boolean
  fetching: boolean
  error: boolean
  columns: ColumnSpec<T>[]
  actions: (row: T) => ReactNode
}) {
  return (
    <>
      <Band title={<PageTitle>{title}</PageTitle>} actions={newButton} />
      <section className="panel mt-5" aria-label={title}>
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <SearchBox
            value={state.q}
            onSearch={(q) => change({ type: 'search', q })}
            label={`Search ${plural}`}
            placeholder={searchPlaceholder}
          />
          {filters}
        </div>
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {loading ? '' : resultText(plural, singular, total)}
        </p>
        {error && !rows.length ? (
          <p className="py-10 text-center font-medium">Couldn't load the {plural}. Check that the server is running.</p>
        ) : loading ? (
          <p className="py-10 text-center text-ink-muted">Loading {plural}...</p>
        ) : rows.length === 0 ? (
          <EmptyResults
            plural={plural}
            q={state.q}
            filtered={filtered}
            onClearSearch={() => change({ type: 'search', q: '' })}
            onClearFilters={onClearFilters}
          />
        ) : (
          <>
            <DataTable
              caption={title}
              rows={rows}
              columns={columns}
              sort={state.sort}
              dir={state.dir}
              onSort={(column) => change({ type: 'sort', column })}
              actions={actions}
              busy={fetching}
            />
            <Pager
              page={state.page}
              size={state.size}
              total={total}
              onPage={(page) => change({ type: 'page', page })}
              onSize={(size) => change({ type: 'size', size })}
            />
          </>
        )}
      </section>
    </>
  )
}
