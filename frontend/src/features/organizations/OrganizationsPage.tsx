import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/Button'
import { emptyMessage } from '../../components/emptyMessage'
import type { TableColumn } from '../../components/DataTable'
import { PageHeader } from '../../components/PageHeader'
import { PagedTable } from '../../components/PagedTable'
import { RowActions } from '../../components/RowActions'
import { SearchBox } from '../../components/SearchBox'
import { useDeleteDialog } from '../../components/useDeleteDialog'
import { money, websiteHref } from '../../lib/format'
import { useOrganizations } from '../../lib/queries'
import type { OrganizationRow } from '../../lib/types'
import { useTableParams } from '../../lib/useTableParams'
import { OrganizationForm } from './OrganizationForm'

export function WebsiteLink({ website }: { website: string | null }) {
  if (!website) return null
  return (
    <a
      href={websiteHref(website)}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-cerulean-ink hover:underline"
    >
      {website.replace(/^https?:\/\//i, '')}
    </a>
  )
}

export function OrganizationsPage() {
  const table = useTableParams({ defaultSort: 'name' })
  const query = { q: table.q, sort: table.sort, order: table.order, page: table.page }
  const list = useOrganizations(query)
  const [editing, setEditing] = useState<number | null | undefined>(undefined)
  const { ask: askDelete, dialog: deleteDialog } = useDeleteDialog('organizations')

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
        cell: (row) => <RowActions name={row.name} onEdit={() => setEditing(row.id)} onDelete={() => askDelete(row)} />,
      },
    ],
    [askDelete],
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
        <PagedTable
          caption="Organizations"
          columns={columns}
          list={list}
          table={table}
          emptyMessage={emptyMessage('organizations', table.q)}
          label="organizations"
        />
      </section>
      <OrganizationForm
        open={editing !== undefined}
        onOpenChange={(open) => !open && setEditing(undefined)}
        organizationId={editing ?? null}
      />
      {deleteDialog}
    </>
  )
}
