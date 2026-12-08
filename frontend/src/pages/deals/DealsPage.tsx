import { Plus } from 'lucide-react'
import { useCallback, useMemo } from 'react'
import { Link } from 'react-router'
import { ConfirmDelete } from '../../components/dialogs/ConfirmDelete'
import { Muted } from '../../components/Muted'
import { LateTag, StageTag } from '../../components/Tag'
import type { ColumnSpec } from '../../components/table/DataTable'
import { DeleteButton, EditButton } from '../../components/table/RowActions'
import { TableShell } from '../../components/table/TableShell'
import { useTableState } from '../../components/table/useTableState'
import { formatDate, money } from '../../lib/format'
import { useTable } from '../../lib/queries'
import { STAGES } from '../../lib/stages'
import type { Deal, StageKey } from '../../lib/types'
import { DealForm } from './DealForm'

export function DealsPage() {
  const [state, change] = useTableState('deals')
  const query = useTable('deals', state)

  const columns = useMemo<ColumnSpec<Deal>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        sortable: true,
        cell: (row) => (
          <Link to={`/deals/${row.id}`} className="font-semibold no-underline hover:underline">
            {row.name}
          </Link>
        ),
      },
      {
        id: 'organization',
        header: 'Organization',
        sortable: true,
        cell: (row) =>
          row.organization_id ? (
            <Link to={`/organizations/${row.organization_id}`} className="no-underline hover:underline">
              {row.organization_name}
            </Link>
          ) : (
            <Muted>No organization</Muted>
          ),
      },
      {
        id: 'contact',
        header: 'Main contact',
        sortable: true,
        cell: (row) =>
          row.contact_id ? (
            <Link to={`/contacts/${row.contact_id}`} className="no-underline hover:underline">
              {row.contact_name}
            </Link>
          ) : (
            <Muted>No main contact</Muted>
          ),
      },
      { id: 'stage', header: 'Stage', sortable: true, cell: (row) => <StageTag stage={row.stage} /> },
      {
        id: 'value',
        header: 'Value (USD)',
        sortable: true,
        align: 'right',
        numeric: true,
        cell: (row) => money(row.value),
      },
      {
        id: 'probability',
        header: 'Probability',
        sortable: true,
        align: 'right',
        numeric: true,
        cell: (row) => `${row.probability}%`,
      },
      {
        id: 'close_date',
        header: 'Close date',
        sortable: true,
        cell: (row) => (
          <span
            className={`inline-flex items-center gap-2 whitespace-nowrap ${row.is_late ? 'font-semibold text-raspberry-strong' : ''}`}
          >
            {row.is_late && <LateTag />}
            {formatDate(row.close_date)}
          </span>
        ),
      },
    ],
    [],
  )

  // Stable, so the table body can skip re-rendering (see DataTable).
  const actions = useCallback(
    (row: Deal) => (
      <>
        <DealForm id={row.id} trigger={<EditButton name={row.name} />} />
        <ConfirmDelete kind="deal" id={row.id} name={row.name} trigger={<DeleteButton name={row.name} />} />
      </>
    ),
    [],
  )

  return (
    <TableShell
      title="Deals"
      singular="deal"
      plural="deals"
      newButton={
        <DealForm
          trigger={
            <button type="button" className="btn btn-primary">
              <Plus size={16} aria-hidden="true" />
              New deal
            </button>
          }
        />
      }
      searchPlaceholder="Search deal, organization or contact"
      filters={
        <>
          <label className="flex items-center gap-2 text-sm font-semibold">
            Stage
            <select
              className="field-input h-10 w-auto pr-8"
              value={state.stage ?? ''}
              onChange={(event) => change({ type: 'stage', stage: (event.target.value || null) as StageKey | null })}
            >
              <option value="">All stages</option>
              {STAGES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <div className="segmented">
            <button type="button" aria-pressed={state.late} onClick={() => change({ type: 'late', late: !state.late })}>
              Late only
            </button>
          </div>
        </>
      }
      filtered={state.stage !== null || state.late}
      onClearFilters={() => {
        change({ type: 'stage', stage: null })
        change({ type: 'late', late: false })
      }}
      state={state}
      change={change}
      rows={query.data?.items ?? []}
      total={query.data?.total ?? 0}
      loading={query.isPending}
      fetching={query.isFetching}
      error={query.isError}
      columns={columns}
      actions={actions}
    />
  )
}
