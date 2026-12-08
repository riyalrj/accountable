import { Plus } from 'lucide-react'
import { useCallback, useMemo } from 'react'
import { Link } from 'react-router'
import { ConfirmDelete } from '../../components/dialogs/ConfirmDelete'
import { Breakable, Muted } from '../../components/Muted'
import { StatusTag } from '../../components/Tag'
import type { ColumnSpec } from '../../components/table/DataTable'
import { DeleteButton, EditButton } from '../../components/table/RowActions'
import { TableShell } from '../../components/table/TableShell'
import { useTableState } from '../../components/table/useTableState'
import { count } from '../../lib/format'
import { useTable } from '../../lib/queries'
import { STATUSES } from '../../lib/stages'
import type { ContactPage, ContactRow, StatusKey } from '../../lib/types'
import { ContactForm } from './ContactForm'

export function ContactsPage() {
  const [state, change] = useTableState('contacts')
  const query = useTable('contacts', state)
  const data = query.data as ContactPage | undefined

  const columns = useMemo<ColumnSpec<ContactRow>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        sortable: true,
        cell: (row) => (
          <Link to={`/contacts/${row.id}`} className="font-semibold no-underline hover:underline">
            {row.name}
          </Link>
        ),
      },
      { id: 'status', header: 'Status', sortable: true, cell: (row) => <StatusTag status={row.status} /> },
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
      { id: 'job_title', header: 'Job title', sortable: true, cell: (row) => row.job_title ?? <Muted>None</Muted> },
      {
        id: 'email',
        header: 'Email',
        sortable: true,
        cell: (row) => (row.email ? <Breakable text={row.email} /> : <Muted>None</Muted>),
      },
      {
        id: 'phone',
        header: 'Phone',
        sortable: true,
        cell: (row) => (row.phone ? <span className="whitespace-nowrap">{row.phone}</span> : <Muted>None</Muted>),
      },
    ],
    [],
  )

  const counts = data?.counts
  const choices: Array<{ key: StatusKey | null; label: string; n: number | undefined }> = [
    { key: null, label: 'All', n: counts?.all },
    ...STATUSES.map((s) => ({ key: s.key, label: s.plural, n: counts?.[s.key] })),
  ]

  // Stable, so the table body can skip re-rendering (see DataTable).
  const actions = useCallback(
    (row: ContactRow) => (
      <>
        <ContactForm id={row.id} trigger={<EditButton name={row.name} />} />
        <ConfirmDelete kind="contact" id={row.id} name={row.name} trigger={<DeleteButton name={row.name} />} />
      </>
    ),
    [],
  )

  return (
    <TableShell
      title="Contacts"
      singular="contact"
      plural="contacts"
      newButton={
        <ContactForm
          trigger={
            <button type="button" className="btn btn-primary">
              <Plus size={16} aria-hidden="true" />
              New contact
            </button>
          }
        />
      }
      searchPlaceholder="Search name, email, phone, title or organization"
      filters={
        <div className="segmented" role="group" aria-label="Filter by status">
          {choices.map((choice) => (
            <button
              key={choice.label}
              type="button"
              aria-pressed={state.status === choice.key}
              onClick={() => change({ type: 'status', status: choice.key })}
            >
              {choice.label}{' '}
              {choice.n !== undefined && (
                <span className="num text-xs font-medium text-ink-muted">{count(choice.n)}</span>
              )}
            </button>
          ))}
        </div>
      }
      filtered={state.status !== null}
      onClearFilters={() => change({ type: 'status', status: null })}
      state={state}
      change={change}
      rows={data?.items ?? []}
      total={data?.total ?? 0}
      loading={query.isPending}
      fetching={query.isFetching}
      error={query.isError}
      columns={columns}
      actions={actions}
    />
  )
}
