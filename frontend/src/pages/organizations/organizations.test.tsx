import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Reply, fakeApi } from '../../test/fakeApi'
import { orgRow, organization } from '../../test/data'
import { currentLocation, renderApp } from '../../test/render'

const page = (items = [orgRow()], total = items.length) => ({ items, total })

describe('the organizations table', () => {
  it('shows a page of organizations from the server', async () => {
    const api = fakeApi({
      'GET /organizations': page(
        [orgRow(), orgRow({ id: 2, name: 'Birch School', industry: null, website: null, open_value: 0 })],
        60,
      ),
    })
    renderApp('/organizations')

    const table = await screen.findByRole('table', { name: 'Organizations' })
    const rows = within(table).getAllByRole('row')
    expect(rows).toHaveLength(3)
    expect(within(rows[1]).getByRole('link', { name: 'Acme Robotics' })).toHaveAttribute('href', '/organizations/1')
    expect(within(rows[1]).getByRole('link', { name: /acme\.example/ })).toHaveAttribute(
      'href',
      'https://www.acme.example',
    )
    expect(within(rows[1]).getByText('$125,000')).toBeInTheDocument()
    expect(within(rows[2]).getAllByText('None')).toHaveLength(2)
    expect(screen.getByTestId('range')).toHaveTextContent('1-25 of 60')
    expect(api.requests.find((r) => r.path === '/organizations')?.params.get('sort')).toBe('name')
  })

  it('sorts, pages and changes the page size through the address', async () => {
    const api = fakeApi({ 'GET /organizations': page([orgRow()], 60) })
    const { user } = renderApp('/organizations')
    await screen.findByRole('table')

    await user.click(screen.getByRole('button', { name: 'Open value (USD)' }))
    await waitFor(() => expect(currentLocation()).toBe('/organizations?sort=open_value&dir=asc'))
    expect(screen.getByRole('columnheader', { name: 'Open value (USD)' })).toHaveAttribute('aria-sort', 'ascending')

    await user.click(screen.getByRole('button', { name: 'Open value (USD)' }))
    await waitFor(() => expect(currentLocation()).toContain('dir=desc'))
    expect(screen.getByRole('columnheader', { name: 'Open value (USD)' })).toHaveAttribute('aria-sort', 'descending')
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'none')

    await user.click(screen.getByRole('button', { name: 'Next page' }))
    await waitFor(() => expect(currentLocation()).toContain('page=2'))
    await user.click(screen.getByRole('button', { name: 'Previous page' }))
    await waitFor(() => expect(currentLocation()).not.toContain('page='))

    await user.selectOptions(screen.getByRole('combobox', { name: 'Rows per page' }), '50')
    await waitFor(() => expect(currentLocation()).toContain('size=50'))
    await waitFor(() => expect(api.requests.some((r) => r.params.get('size') === '50')).toBe(true))
  })

  it('searches as you type, and says when nothing matches', async () => {
    const api = fakeApi({
      'GET /organizations': ({ params }: { params: URLSearchParams }) =>
        params.get('q') === 'zzz' ? page([]) : page([orgRow()]),
    })
    const { user } = renderApp('/organizations')
    await screen.findByRole('table')

    await user.type(screen.getByRole('searchbox', { name: 'Search organizations' }), 'zzz')
    expect(await screen.findByText("No organizations match 'zzz'.")).toBeInTheDocument()
    expect(currentLocation()).toBe('/organizations?q=zzz')
    expect(api.requests.filter((r) => r.params.get('q') === 'zzz')).not.toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(await screen.findByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('searchbox')).toHaveValue('')

    await user.type(screen.getByRole('searchbox'), 'zz')
    await user.click(screen.getByRole('button', { name: 'Clear the search box' }))
    expect(screen.getByRole('searchbox')).toHaveValue('')
  })

  it('says when there are none yet, and when the server is away', async () => {
    fakeApi({ 'GET /organizations': page([]) })
    renderApp('/organizations')
    expect(await screen.findByText('No organizations yet.')).toBeInTheDocument()
  })

  it('says when the list could not be loaded', async () => {
    fakeApi({ 'GET /organizations': new Reply(500, { detail: 'Boom' }) })
    renderApp('/organizations')
    expect(
      await screen.findByText("Couldn't load the organizations. Check that the server is running."),
    ).toBeInTheDocument()
  })
})

describe('the organization form', () => {
  it('adds an organization, checking the name first', async () => {
    const api = fakeApi({
      'GET /organizations': page(),
      'GET /industries': ['Manufacturing', 'Education'],
      'POST /organizations': organization({ id: 9, name: 'Cobalt Labs' }),
    })
    const { user } = renderApp('/organizations')
    await user.click(await screen.findByRole('button', { name: 'New organization' }))
    const dialog = await screen.findByRole('dialog', { name: 'New organization' })

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('Enter a name.')).toBeInTheDocument()
    expect(within(dialog).getByRole('textbox', { name: /^Name/ })).toHaveAttribute('aria-invalid', 'true')

    await user.type(within(dialog).getByRole('textbox', { name: /^Name/ }), 'Cobalt Labs')
    await user.type(within(dialog).getByRole('textbox', { name: 'Website' }), 'cobalt.example')
    await user.type(within(dialog).getByRole('combobox', { name: 'Industry' }), 'Software')
    await user.type(within(dialog).getByRole('textbox', { name: 'Notes' }), 'Met at the fair.')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(api.sent('POST', '/organizations')[0].body).toEqual({
      name: 'Cobalt Labs',
      website: 'cobalt.example',
      industry: 'Software',
      notes: 'Met at the fair.',
    })
    expect(await screen.findByText('Organization saved.')).toBeInTheDocument()
  })

  it('edits an organization and shows the server’s errors on their fields', async () => {
    const api = fakeApi({
      'GET /organizations': page(),
      'GET /organizations/1': organization(),
      'PATCH /organizations/1': new Reply(422, { errors: { name: 'That name is taken.' } }),
    })
    const { user } = renderApp('/organizations')
    await user.click(await screen.findByRole('button', { name: 'Edit Acme Robotics' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit organization' })
    await waitFor(() => expect(within(dialog).getByRole('textbox', { name: /^Name/ })).toHaveValue('Acme Robotics'))
    expect(within(dialog).getByRole('textbox', { name: 'Notes' })).toHaveValue('Three plants.\nPays on time.')

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('That name is taken.')).toBeInTheDocument()
    expect(api.sent('PATCH', '/organizations/1')).toHaveLength(1)
  })

  it('keeps the form open with a message when saving fails', async () => {
    fakeApi({
      'GET /organizations': page(),
      'POST /organizations': new Reply(500, { detail: 'The database is locked.' }),
    })
    const { user } = renderApp('/organizations')
    await user.click(await screen.findByRole('button', { name: 'New organization' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByRole('textbox', { name: /^Name/ }), 'Cobalt Labs')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await screen.findByText("Couldn't save. The database is locked.")).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})

describe('deleting an organization', () => {
  it('says what happens to its contacts and deals, then deletes it', async () => {
    const api = fakeApi({
      'GET /organizations': page(),
      'GET /organizations/1/delete-impact': { contacts: 3, deals: 1 },
      'DELETE /organizations/1': undefined,
    })
    const { user } = renderApp('/organizations')
    await user.click(await screen.findByRole('button', { name: 'Delete Acme Robotics' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Acme Robotics?' })
    expect(
      await within(dialog).findByText(
        "Its 3 contacts and 1 deal will be kept, with no organization. This can't be undone.",
      ),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()

    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(api.sent('DELETE', '/organizations/1')).toHaveLength(1)
    expect(await screen.findByText('Organization deleted.')).toBeInTheDocument()
  })

  it('says when there is nothing linked, and when the check or the delete fails', async () => {
    fakeApi({
      'GET /organizations': page([orgRow(), orgRow({ id: 2, name: 'Birch School' })]),
      'GET /organizations/1/delete-impact': { contacts: 0, deals: 0 },
      'GET /organizations/2/delete-impact': new Reply(500),
      'DELETE /organizations/1': new Reply(500, { detail: 'Locked.' }),
    })
    const { user } = renderApp('/organizations')
    await user.click(await screen.findByRole('button', { name: 'Delete Birch School' }))
    expect(await screen.findByText("Couldn't load what would be deleted.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await user.click(screen.getByRole('button', { name: 'Delete Acme Robotics' }))
    expect(await screen.findByText("It has no contacts or deals. This can't be undone.")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText("Couldn't delete. Locked.")).toBeInTheDocument()
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })
})

describe('the organization page', () => {
  it('shows its details, contacts and deals', async () => {
    fakeApi({ 'GET /organizations/1': organization() })
    renderApp('/organizations/1')

    expect(await screen.findByRole('heading', { level: 1, name: 'Acme Robotics' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Contacts (2)' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Dana Whitfield' })).toHaveAttribute('href', '/contacts/11')
    expect(screen.getByText('Head of Operations · dana@acme.example')).toBeInTheDocument()
    expect(screen.getByText('No details')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Deals (2)' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Acme spares' })).toHaveAttribute('href', '/deals/22')
    expect(screen.getByText('Late')).toBeInTheDocument()
    expect(screen.getByText('No main contact')).toBeInTheDocument()
  })

  it('shows empty lists and missing details plainly', async () => {
    fakeApi({
      'GET /organizations/1': organization({ website: null, industry: null, notes: null, contacts: [], deals: [] }),
    })
    renderApp('/organizations/1')
    expect(await screen.findByText('No contacts yet.')).toBeInTheDocument()
    expect(screen.getByText('No deals yet.')).toBeInTheDocument()
    expect(screen.getAllByText('None')).toHaveLength(3)
  })

  it('goes back to the list after a delete', async () => {
    fakeApi({
      'GET /organizations/1': organization(),
      'GET /organizations/1/delete-impact': { contacts: 2, deals: 0 },
      'DELETE /organizations/1': undefined,
      'GET /organizations': page([]),
    })
    const { user } = renderApp('/organizations/1')
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(
      await screen.findByText("Its 2 contacts will be kept, with no organization. This can't be undone."),
    ).toBeInTheDocument()
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(currentLocation()).toBe('/organizations'))
  })

  it('opens Add contact with the organization chosen', async () => {
    fakeApi({ 'GET /organizations/1': organization(), 'GET /organizations/options': [] })
    const { user } = renderApp('/organizations/1')
    await user.click(await screen.findByRole('button', { name: 'Add contact' }))
    const dialog = await screen.findByRole('dialog', { name: 'New contact' })
    expect(within(dialog).getByRole('button', { name: /^Organization/ })).toHaveTextContent('Acme Robotics')
  })

  it('says when the organization does not exist or could not be loaded', async () => {
    fakeApi({ 'GET /organizations/1': new Reply(404), 'GET /organizations/2': new Reply(500) })
    renderApp('/organizations/1')
    expect(await screen.findByRole('heading', { name: "This organization doesn't exist" })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Organizations' })).toHaveAttribute('href', '/organizations')
  })

  it('says when it could not be loaded', async () => {
    fakeApi({ 'GET /organizations/2': new Reply(500) })
    renderApp('/organizations/2')
    expect(await screen.findByText("Couldn't load the organization.")).toBeInTheDocument()
  })

  it('treats an address that is not a number as not found', async () => {
    fakeApi({})
    renderApp('/organizations/abc')
    expect(await screen.findByRole('heading', { name: "This organization doesn't exist" })).toBeInTheDocument()
  })
})
