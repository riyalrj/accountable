import { Plus } from 'lucide-react'
import { useCallback, useMemo } from 'react'
import { Link } from 'react-router'
import { ConfirmDelete } from '../../components/dialogs/ConfirmDelete'
import { Muted, WebsiteLink } from '../../components/Muted'
import type { ColumnSpec } from '../../components/table/DataTable'
import { DeleteButton, EditButton } from '../../components/table/RowActions'
import { TableShell } from '../../components/table/TableShell'
import { useTableState } from '../../components/table/useTableState'
import { count, money } from '../../lib/format'
import { useTable } from '../../lib/queries'
import type { OrganizationRow } from '../../lib/types'
import { OrganizationForm } from './OrganizationForm'

export function OrganizationsPage() {
  const [state, change] = useTableState('organizations')
  const query = useTable('organizations', state)

  const columns = useMemo<ColumnSpec<OrganizationRow>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        sortable: true,
        cell: (row) => (
          <Link to={`/organizations/${row.id}`} className="font-semibold no-underline hover:underline">
            {row.name}
          </Link>
        ),
      },
      { id: 'industry', header: 'Industry', sortable: true, cell: (row) => row.industry ?? <Muted>None</Muted> },
      {
        id: 'website',
        header: 'Website',
        sortable: true,
        cell: (row) => (row.website ? <WebsiteLink website={row.website} /> : <Muted>None</Muted>),
      },
      {
        id: 'contacts',
        header: 'Contacts',
        sortable: true,
        align: 'right',
        numeric: true,
        cell: (row) => count(row.contacts),
      },
      {
        id: 'open_deals',
        header: 'Open deals',
        sortable: true,
        align: 'right',
        numeric: true,
        cell: (row) => count(row.open_deals),
      },
      {
        id: 'open_value',
        header: 'Open value (USD)',
        sortable: true,
        align: 'right',
        numeric: true,
        cell: (row) => money(row.open_value),
      },
    ],
    [],
  )

  // Stable, so the table body can skip re-rendering (see DataTable).
  const actions = useCallback(
    (row: OrganizationRow) => (
      <>
        <OrganizationForm id={row.id} trigger={<EditButton name={row.name} />} />
        <ConfirmDelete kind="organization" id={row.id} name={row.name} trigger={<DeleteButton name={row.name} />} />
      </>
    ),
    [],
  )

  return (
    <TableShell
      title="Organizations"
      singular="organization"
      plural="organizations"
      newButton={
        <OrganizationForm
          trigger={
            <button type="button" className="btn btn-primary">
              <Plus size={16} aria-hidden="true" />
              New organization
            </button>
          }
        />
      }
      searchPlaceholder="Search name, industry or website"
      filtered={false}
      onClearFilters={() => undefined}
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
