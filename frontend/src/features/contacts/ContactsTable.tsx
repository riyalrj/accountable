import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { StatusBadge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { DataTable, emptyMessage } from '../../components/DataTable'
import type { TableColumn } from '../../components/DataTable'
import { FilterButtons } from '../../components/Filters'
import { Pagination } from '../../components/Pagination'
import { RowActions } from '../../components/RowActions'
import { SearchBox } from '../../components/SearchBox'
import { LoadError } from '../../components/States'
import { useDeleteDialog } from '../../components/useDeleteDialog'
import { useContacts } from '../../lib/queries'
import type { ContactRow, Ref } from '../../lib/types'
import { usePageInRange, useTableParams } from '../../lib/useTableParams'
import { ContactForm } from './ContactForm'

const STATUS_FILTER = [
  { value: '', label: 'All' },
  { value: 'lead', label: 'Lead' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'customer', label: 'Customer' },
]

type Props = {
  /** On an organization's page: only its contacts, and new ones start at it. */
  organization?: Ref
  prefix?: string
  /** Shows the New contact button above the table, for record pages. */
  showNewButton?: boolean
  /** Opens the add form from outside, such as the page header's button. */
  newOpen?: boolean
  onNewOpenChange?: (open: boolean) => void
}

export function ContactsTable({ organization, prefix = '', showNewButton = false, newOpen, onNewOpenChange }: Props) {
  const table = useTableParams({ defaultSort: 'name', filters: ['status'] as const, prefix })
  const query = {
    q: table.q,
    sort: table.sort,
    order: table.order,
    page: table.page,
    status: table.filters.status,
    organization_id: organization?.id,
  }
  const list = useContacts(query)
  const { data, isFetching, isError, refetch } = list
  const pastEnd = usePageInRange(table, list)
  const [editing, setEditing] = useState<number | null | undefined>(undefined)
  const remove = useDeleteDialog('contacts')
  const formOpen = editing !== undefined || Boolean(newOpen)

  const columns = useMemo<TableColumn<ContactRow>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        sortable: true,
        cell: (row) => (
          <Link to={`/contacts/${row.id}`} className="font-semibold hover:underline">
            {row.name}
          </Link>
        ),
      },
      ...(organization
        ? []
        : [
            {
              id: 'organization',
              header: 'Organization',
              sortable: true,
              cell: (row: ContactRow) =>
                row.organization ? (
                  <Link to={`/organizations/${row.organization.id}`} className="hover:underline">
                    {row.organization.name}
                  </Link>
                ) : (
                  <span className="text-ink-muted">None</span>
                ),
            },
          ]),
      { id: 'job_title', header: 'Job title', sortable: true, cell: (row) => row.job_title },
      { id: 'email', header: 'Email', sortable: true, cell: (row) => row.email },
      { id: 'phone', header: 'Phone', sortable: true, cell: (row) => <span className="whitespace-nowrap">{row.phone}</span> },
      { id: 'status', header: 'Status', sortable: true, cell: (row) => <StatusBadge status={row.status} /> },
      {
        id: 'actions',
        header: 'Actions',
        className: 'w-24 text-right',
        cell: (row) => <RowActions name={row.name} onEdit={() => setEditing(row.id)} onDelete={() => remove.ask(row)} />,
      },
    ],
    [organization, remove.ask],
  )

  const filtered = Boolean(table.filters.status)
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox label="Search contacts" value={table.searchText} onChange={table.setSearchText} />
        <FilterButtons label="Status" value={table.filters.status} onChange={(v) => table.setFilter('status', v)} options={STATUS_FILTER} />
        {showNewButton && (
          <Button className="ml-auto" onClick={() => setEditing(null)}>
            <Plus aria-hidden="true" className="size-4" />
            New contact
          </Button>
        )}
      </div>
      {isError ? (
        <LoadError onRetry={() => refetch()} />
      ) : (
        <>
          <DataTable
            caption={organization ? `Contacts at ${organization.name}` : 'Contacts'}
            columns={columns}
            rows={data?.items ?? []}
            sort={table.sort}
            order={table.order}
            onSort={table.setSort}
            emptyMessage={emptyMessage('contacts', table.q, filtered)}
            busy={(!data && isFetching) || pastEnd}
          />
          {data && data.total > 0 && !pastEnd && (
            <Pagination page={table.page} pageSize={data.page_size} total={data.total} onPage={table.setPage} label="contacts" />
          )}
        </>
      )}
      <ContactForm
        open={formOpen}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(undefined)
            onNewOpenChange?.(false)
          }
        }}
        contactId={editing ?? null}
        organization={organization ?? null}
      />
      {remove.dialog}
    </>
  )
}
