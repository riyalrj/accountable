import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '../../test/helpers'
import { maya, sampleApi } from '../../test/sampleData'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the contacts list', () => {
  it('shows each contact with their organization and status', async () => {
    sampleApi()
    renderApp('/contacts')
    const table = await screen.findByRole('table', { name: 'Contacts' })
    const maya = (await within(table).findByRole('link', { name: 'Maya Chen' })).closest('tr')!
    expect(within(maya).getByRole('link', { name: 'Halden Foods' })).toHaveAttribute('href', '/organizations/1')
    expect(maya).toHaveTextContent('Customer')
    const ben = within(table).getByRole('link', { name: 'Ben Okafor' }).closest('tr')!
    expect(ben).toHaveTextContent('None')
    expect(ben).toHaveTextContent('Lead')
  })

  it('filters by status', async () => {
    const user = userEvent.setup()
    const calls = sampleApi()
    renderApp('/contacts')
    await screen.findByRole('link', { name: 'Maya Chen' })

    const status = screen.getByRole('radiogroup', { name: 'Status' })
    await user.click(within(status).getByRole('radio', { name: 'Customer' }))
    await waitFor(() =>
      expect(calls.some((call) => call.path === '/api/contacts' && call.params.get('status') === 'customer')).toBe(
        true,
      ),
    )
    expect(within(status).getByRole('radio', { name: 'Customer' })).toBeChecked()
  })

  it('says when no contact matches the filters', async () => {
    const user = userEvent.setup()
    sampleApi({
      'GET /api/contacts': (url: URL) => ({
        items: url.searchParams.get('status') ? [] : [maya],
        total: 0,
        page: 1,
        page_size: 25,
      }),
    })
    renderApp('/contacts')
    await screen.findByRole('link', { name: 'Maya Chen' })
    await user.click(
      within(screen.getByRole('radiogroup', { name: 'Status' })).getByRole('radio', { name: 'Qualified' }),
    )
    expect(await screen.findByText('No contacts match these filters.')).toBeInTheDocument()
  })

  it('adds a contact from the page header', async () => {
    const user = userEvent.setup()
    const calls = sampleApi({ 'POST /api/contacts': { ...maya, id: 12, name: 'Ravi Shah' } })
    renderApp('/contacts')
    await screen.findByRole('link', { name: 'Maya Chen' })

    await user.click(screen.getByRole('button', { name: 'New contact' }))
    const dialog = await screen.findByRole('dialog', { name: 'New contact' })
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Ravi Shah')
    await user.type(within(dialog).getByRole('textbox', { name: /Email/ }), 'not-an-email')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('Enter a valid email address, such as name@example.com')).toBeInTheDocument()

    await user.clear(within(dialog).getByRole('textbox', { name: /Email/ }))
    await user.type(within(dialog).getByRole('textbox', { name: /Email/ }), 'ravi@example.com')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Contact saved')).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({
      name: 'Ravi Shah',
      email: 'ravi@example.com',
      organization_id: null,
      status: 'lead',
    })
  })

  it('edits a contact from its row', async () => {
    const user = userEvent.setup()
    const calls = sampleApi({ 'PATCH /api/contacts/7': { ...maya, job_title: 'COO' } })
    renderApp('/contacts')
    await user.click(await screen.findByRole('button', { name: 'Edit Maya Chen' }))

    const dialog = await screen.findByRole('dialog', { name: 'Edit contact' })
    const title = within(dialog).getByRole('textbox', { name: /Job title/ })
    await waitFor(() => expect(title).toHaveValue('Head of Operations'))
    await user.clear(title)
    await user.type(title, 'COO')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Contact saved')).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ job_title: 'COO' })
  })

  it('says what else goes when a contact is deleted', async () => {
    const user = userEvent.setup()
    sampleApi({
      'GET /api/contacts/7/delete-preview': {
        name: 'Maya Chen',
        activities: 2,
        deals: 1,
        organization: { id: 1, name: 'Halden Foods' },
      },
      'DELETE /api/contacts/7': () => new Response(null, { status: 500 }),
    })
    renderApp('/contacts')
    await user.click(await screen.findByRole('button', { name: 'Delete Maya Chen' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete contact' })
    expect(await within(dialog).findByText(/Delete Maya Chen\?/)).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await within(dialog).findByText("Couldn't delete the contact. Try again.")).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })
})

describe("a contact's page", () => {
  it('shows their details, their deals and their timeline', async () => {
    sampleApi()
    renderApp('/contacts/7')
    expect(await screen.findByRole('heading', { name: 'Maya Chen' })).toBeInTheDocument()
    expect(screen.getByText('Head of Operations, Halden Foods')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'maya@haldenfoods.example.com' })).toHaveAttribute(
      'href',
      'mailto:maya@haldenfoods.example.com',
    )
    expect(await screen.findByRole('table', { name: 'Deals with Maya Chen as main contact' })).toHaveTextContent(
      'Halden renewal',
    )
    const timeline = await screen.findByRole('list', { name: 'Timeline entries' })
    expect(timeline).toHaveTextContent('Walked through the renewal terms')
    expect(timeline).toHaveTextContent('Moved from Qualified to Proposal')
  })

  it('offers a new deal only to a contact at an organization', async () => {
    sampleApi()
    renderApp('/contacts/8')
    await screen.findByRole('heading', { name: 'Ben Okafor' })
    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'New deal' })).not.toBeInTheDocument()
  })

  it('goes back to the list once they are deleted', async () => {
    const user = userEvent.setup()
    sampleApi({
      'GET /api/contacts/8/delete-preview': { name: 'Ben Okafor', activities: 0, deals: 0, organization: null },
      'DELETE /api/contacts/8': () => new Response(null, { status: 204 }),
    })
    renderApp('/contacts/8')
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete contact' })
    await within(dialog).findByText(/Delete Ben Okafor\?/)
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('heading', { name: 'Contacts' })).toBeInTheDocument()
  })

  it('says so when the contact no longer exists', async () => {
    sampleApi()
    renderApp('/contacts/99')
    expect(await screen.findByRole('link', { name: 'Back to contacts' })).toHaveAttribute('href', '/contacts')
  })
})
