import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { DataTable } from './DataTable'
import { emptyMessage } from './emptyMessage'
import type { TableColumn } from './DataTable'
import type { Order } from '../lib/useTableParams'

type Row = { id: number; name: string; value: number }

const columns: TableColumn<Row>[] = [
  { id: 'name', header: 'Name', cell: (row) => row.name, sortable: true },
  { id: 'value', header: 'Value', cell: (row) => `$${row.value}`, sortable: true, numeric: true },
  { id: 'actions', header: 'Actions', cell: () => 'Edit' },
]

const rows: Row[] = [
  { id: 1, name: 'Renewal', value: 100 },
  { id: 2, name: 'Analyst seats', value: 50 },
]

function Harness({ onSort }: { onSort: (column: string, order: Order) => void }) {
  const [sort, setSort] = useState('name')
  const [order, setOrder] = useState<Order>('asc')
  return (
    <DataTable
      caption="Deals"
      columns={columns}
      rows={rows}
      sort={sort}
      order={order}
      emptyMessage="No deals yet."
      onSort={(column) => {
        const next: Order = column === sort && order === 'asc' ? 'desc' : 'asc'
        setSort(column)
        setOrder(next)
        onSort(column, next)
      }}
    />
  )
}

describe('DataTable', () => {
  it('renders the rows', () => {
    render(<Harness onSort={() => {}} />)
    const table = screen.getByRole('table', { name: 'Deals' })
    expect(within(table).getAllByRole('row')).toHaveLength(3)
    expect(within(table).getByRole('cell', { name: '$100' })).toBeInTheDocument()
  })

  it('asks for a sort when a heading is clicked, reverses it on a second click, and sets aria-sort', async () => {
    const user = userEvent.setup()
    const onSort = vi.fn()
    render(<Harness onSort={onSort} />)
    const nameHeading = screen.getByRole('columnheader', { name: /Name/ })
    const valueHeading = screen.getByRole('columnheader', { name: /Value/ })
    expect(nameHeading).toHaveAttribute('aria-sort', 'ascending')
    expect(valueHeading).toHaveAttribute('aria-sort', 'none')
    expect(screen.getByRole('columnheader', { name: 'Actions' })).not.toHaveAttribute('aria-sort')

    await user.click(within(valueHeading).getByRole('button'))
    expect(onSort).toHaveBeenLastCalledWith('value', 'asc')
    expect(valueHeading).toHaveAttribute('aria-sort', 'ascending')
    expect(nameHeading).toHaveAttribute('aria-sort', 'none')

    await user.click(within(valueHeading).getByRole('button'))
    expect(onSort).toHaveBeenLastCalledWith('value', 'desc')
    expect(valueHeading).toHaveAttribute('aria-sort', 'descending')
  })

  it('shows the search in the empty message', () => {
    render(
      <DataTable
        caption="Deals"
        columns={columns}
        rows={[]}
        sort="name"
        order="asc"
        onSort={() => {}}
        emptyMessage={emptyMessage('deals', 'acme')}
      />,
    )
    expect(screen.getByText("No deals match 'acme'.")).toBeInTheDocument()
  })

  it('says so plainly when there is nothing yet', () => {
    expect(emptyMessage('contacts', '')).toBe('No contacts yet.')
  })
})
