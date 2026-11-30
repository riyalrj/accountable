import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/Button'
import { DataTable, emptyMessage } from '../../components/DataTable'
import type { TableColumn } from '../../components/DataTable'
import { PageHeader } from '../../components/PageHeader'
import { Pagination } from '../../components/Pagination'
import { RowActions } from '../../components/RowActions'
import { SearchBox } from '../../components/SearchBox'
import { LoadError } from '../../components/States'
import { useDeleteDialog } from '../../components/useDeleteDialog'
import { money, websiteHref } from '../../lib/format'
import { useOrganizations } from '../../lib/queries'
import type { OrganizationRow } from '../../lib/types'
import { usePageInRange, useTableParams } from '../../lib/useTableParams'
import { OrganizationForm } from './OrganizationForm'

export function WebsiteLink({ website }: { website: string | null }) {
  if (!website) return null
  return (
    <a href={websiteHref(website)} target="_blank" rel="noreferrer" className="font-medium text-cerulean-ink hover:underline">
      {website.replace(/^https?:\/\//i, '')}
    </a>
  )
}

export function OrganizationsPage() {
  const table = useTableParams({ defaultSort: 'name' })
  const query = { q: table.q, sort: table.sort, order: table.order, page: table.page }
  const list = useOrganizations(query)
  const { data, isFetching, isError, refetch } = list
  const pastEnd = usePageInRange(table, list)
  const [editing, setEditing] = useState<number | null | undefined>(undefined)
  const remove = useDeleteDialog('organizations')

  const columns = useMemo<TableColumn<OrganizationRow>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        sortable: true,
        cell: (row) => (
          <Link to={`/organizations/${row.id}`} className="font-semibold hover:underline">
            {row.name}
          </Link>
        ),
      },
      { id: 'industry', header: 'Industry', sortable: true, cell: (row) => row.industry },
      { id: 'website', header: 'Website', sortable: true, cell: (row) => <WebsiteLink website={row.website} /> },
      { id: 'contacts', header: 'Contacts', sortable: true, numeric: true, cell: (row) => row.contact_count },
      { id: 'open_deals', header: 'Open deals', sortable: true, numeric: true, cell: (row) => row.open_deal_count },
      { id: 'open_value', header: 'Open value', sortable: true, numeric: true, cell: (row) => money(row.open_value) },
      {
        id: 'actions',
        header: 'Actions',
        className: 'w-24 text-right',
        cell: (row) => <RowActions name={row.name} onEdit={() => setEditing(row.id)} onDelete={() => remove.ask(row)} />,
      },
    ],
    [remove.ask],
  )

  return (
    <>
      <PageHeader
        title="Organizations"
        actions={
          <Button variant="primary" onClick={() => setEditing(null)}>
            <Plus aria-hidden="true" className="size-4" />
            New organization
          </Button>
        }
      />
      <section aria-label="Organizations" className="rounded-panel bg-panel px-[22px] py-5 shadow-panel">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBox label="Search organizations" value={table.searchText} onChange={table.setSearchText} />
        </div>
        {isError ? (
          <LoadError onRetry={() => refetch()} />
        ) : (
          <>
            <DataTable
              caption="Organizations"
              columns={columns}
              rows={data?.items ?? []}
              sort={table.sort}
              order={table.order}
              onSort={table.setSort}
              emptyMessage={emptyMessage('organizations', table.q)}
              busy={(!data && isFetching) || pastEnd}
            />
            {data && data.total > 0 && !pastEnd && (
              <Pagination page={table.page} pageSize={data.page_size} total={data.total} onPage={table.setPage} label="organizations" />
            )}
          </>
        )}
      </section>
      <OrganizationForm
        open={editing !== undefined}
        onOpenChange={(open) => !open && setEditing(undefined)}
        organizationId={editing ?? null}
      />
      {remove.dialog}
    </>
  )
}
