import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { LateBadge, StageBadge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { emptyMessage } from '../../components/emptyMessage'
import type { TableColumn } from '../../components/DataTable'
import { SelectField } from '../../components/Fields'
import { Toggle } from '../../components/Filters'
import { PagedTable } from '../../components/PagedTable'
import { RowActions } from '../../components/RowActions'
import { SearchBox } from '../../components/SearchBox'
import { useDeleteDialog } from '../../components/useDeleteDialog'
import { formatDate, money, percent } from '../../lib/format'
import { useDeals, useMeta } from '../../lib/queries'
import { STAGE_STYLE } from '../../lib/stageStyle'
import type { DealRow, Ref } from '../../lib/types'
import { useTableParams } from '../../lib/useTableParams'
import { DealForm } from './DealForm'
import type { DealPreset } from './dealFormLogic'

const ALL_STAGES = 'all'

function caption(organization: Ref | undefined, contact: Ref | undefined): string {
  if (organization) return `Deals with ${organization.name}`
  if (contact) return `Deals with ${contact.name} as main contact`
  return 'Deals'
}

type Props = {
  organization?: Ref
  contact?: Ref
  prefix?: string
  showNewButton?: boolean
  newOpen?: boolean
  onNewOpenChange?: (open: boolean) => void
  /** What a new deal starts with, when that's more than this table's organization or contact. */
  preset?: DealPreset
}

export function DealsTable({
  organization,
  contact,
  prefix = '',
  showNewButton = false,
  newOpen,
  onNewOpenChange,
  preset,
}: Props) {
  const table = useTableParams({ defaultSort: 'close_date', filters: ['stage', 'late'] as const, prefix })
  const meta = useMeta()
  const stageNames = useMemo(
    () => Object.fromEntries((meta.data?.stages ?? []).map((s) => [s.key, s.name])) as Record<string, string>,
    [meta.data],
  )
  const query = {
    q: table.q,
    sort: table.sort,
    order: table.order,
    page: table.page,
    stage: table.filters.stage,
    late: table.filters.late === 'true',
    organization_id: organization?.id,
    contact_id: contact?.id,
  }
  const list = useDeals(query)
  const [editing, setEditing] = useState<number | null | undefined>(undefined)
  const { ask: askDelete, dialog: deleteDialog } = useDeleteDialog('deals')
  const formOpen = editing !== undefined || Boolean(newOpen)

  const columns = useMemo<TableColumn<DealRow>[]>(() => {
    const all: (TableColumn<DealRow> | false)[] = [
      {
        id: 'name',
        header: 'Name',
        sortable: true,
        cell: (row) => (
          <Link to={`/deals/${row.id}`} className="font-semibold hover:underline">
            {row.name}
          </Link>
        ),
      },
      !organization && {
        id: 'organization',
        header: 'Organization',
        sortable: true,
        cell: (row) => (
          <Link to={`/organizations/${row.organization.id}`} className="hover:underline">
            {row.organization.name}
          </Link>
        ),
      },
      !contact && {
        id: 'contact',
        header: 'Main contact',
        sortable: true,
        cell: (row) =>
          row.contact ? (
            <Link to={`/contacts/${row.contact.id}`} className="hover:underline">
              {row.contact.name}
            </Link>
          ) : (
            <span className="text-ink-muted">None</span>
          ),
      },
      {
        id: 'stage',
        header: 'Stage',
        sortable: true,
        cell: (row) => <StageBadge stage={row.stage} name={stageNames[row.stage] ?? row.stage} />,
      },
      { id: 'value', header: 'Value', sortable: true, numeric: true, cell: (row) => money(row.value) },
      {
        id: 'probability',
        header: 'Probability',
        sortable: true,
        numeric: true,
        cell: (row) => percent(row.probability),
      },
      {
        id: 'close_date',
        header: 'Close date',
        sortable: true,
        cell: (row) => (
          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            {formatDate(row.close_date)}
            {row.late && <LateBadge />}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        className: 'w-24 text-right',
        cell: (row) => <RowActions name={row.name} onEdit={() => setEditing(row.id)} onDelete={() => askDelete(row)} />,
      },
    ]
    return all.filter((column): column is TableColumn<DealRow> => column !== false)
  }, [organization, contact, askDelete, stageNames])

  const filtered = Boolean(table.filters.stage || table.filters.late)
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox label="Search deals" value={table.searchText} onChange={table.setSearchText} />
        <div className="w-48">
          <StageFilter
            value={table.filters.stage}
            onChange={(value) => table.setFilter('stage', value)}
            stages={(meta.data?.stages ?? []).map((s) => ({
              value: s.key,
              label: s.name,
              swatch: STAGE_STYLE[s.key].fill,
            }))}
          />
        </div>
        <Toggle
          label="Late only"
          checked={table.filters.late === 'true'}
          onChange={(on) => table.setFilter('late', on ? 'true' : '')}
        />
        {showNewButton && (
          <Button className="ml-auto" onClick={() => setEditing(null)}>
            <Plus aria-hidden="true" className="size-4" />
            New deal
          </Button>
        )}
      </div>
      <PagedTable
        caption={caption(organization, contact)}
        columns={columns}
        list={list}
        table={table}
        emptyMessage={emptyMessage('deals', table.q, filtered)}
        label="deals"
      />
      <DealForm
        open={formOpen}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(undefined)
            onNewOpenChange?.(false)
          }
        }}
        dealId={editing ?? null}
        preset={preset ?? { organization: organization ?? null, contact: contact ?? null }}
      />
      {deleteDialog}
    </>
  )
}

function StageFilter({
  value,
  onChange,
  stages,
}: {
  value: string
  onChange: (value: string) => void
  stages: { value: string; label: string; swatch: string }[]
}) {
  return (
    <div className="[&_label]:sr-only">
      <SelectField
        label="Stage filter"
        value={value || ALL_STAGES}
        onChange={(next) => onChange(next === ALL_STAGES ? '' : next)}
        options={[{ value: ALL_STAGES, label: 'All stages' }, ...stages]}
      />
    </div>
  )
}
