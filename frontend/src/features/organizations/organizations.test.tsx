import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '../../test/helpers'
import { halden, sampleApi } from '../../test/sampleData'

afterEach(() => {
  vi.unstubAllGlobals()
})

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('the organizations list', () => {
  it('shows each organization with its figures and a link to its page', async () => {
    sampleApi()
    renderApp('/organizations')
    const table = await screen.findByRole('table', { name: 'Organizations' })
    expect(await within(table).findByRole('link', { name: 'Halden Foods' })).toHaveAttribute('href', '/organizations/1')
    const row = within(table).getByRole('link', { name: 'Halden Foods' }).closest('tr')!
    expect(row).toHaveTextContent('Food')
    expect(row).toHaveTextContent('haldenfoods.example.com')
    expect(row).toHaveTextContent('$48,000')
    expect(within(table).getByRole('link', { name: 'Orrin Analytics' })).toBeInTheDocument()
  })

  it('narrows the list to what is typed in the search box', async () => {
    const user = userEvent.setup()
    const calls = sampleApi()
    renderApp('/organizations')
    await screen.findByRole('link', { name: 'Halden Foods' })

    await user.type(screen.getByRole('searchbox', { name: 'Search organizations' }), 'orrin')
    // A pause in the typing can search for part of the word first, so wait for the whole word.
    const searches = () =>
      calls.filter((call) => call.path === '/api/organizations').map((call) => call.params.get('q'))
    await waitFor(() => expect(searches()).toContain('orrin'))
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Halden Foods' })).not.toBeInTheDocument())
    expect(screen.getByRole('link', { name: 'Orrin Analytics' })).toBeInTheDocument()
  })

  it('says when nothing matches the search', async () => {
    const user = userEvent.setup()
    sampleApi()
    renderApp('/organizations')
    await screen.findByRole('link', { name: 'Halden Foods' })
    await user.type(screen.getByRole('searchbox', { name: 'Search organizations' }), 'zzz')
    expect(await screen.findByText("No organizations match 'zzz'.")).toBeInTheDocument()
  })

  it('sorts by a column when its header is clicked, then reverses it', async () => {
    const user = userEvent.setup()
    const calls = sampleApi()
    renderApp('/organizations')
    await screen.findByRole('link', { name: 'Halden Foods' })

    await user.click(screen.getByRole('button', { name: 'Industry' }))
    await waitFor(() =>
      expect(screen.getByRole('columnheader', { name: 'Industry' })).toHaveAttribute('aria-sort', 'ascending'),
    )
    await user.click(screen.getByRole('button', { name: 'Industry' }))
    await waitFor(() =>
      expect(screen.getByRole('columnheader', { name: 'Industry' })).toHaveAttribute('aria-sort', 'descending'),
    )
    const sorted = calls.filter((call) => call.path === '/api/organizations' && call.params.get('sort') === 'industry')
    expect(sorted.map((call) => call.params.get('order'))).toEqual(['asc', 'desc'])
  })

  it('adds an organization, suggesting the industries already in use', async () => {
    const user = userEvent.setup()
    const calls = sampleApi({ 'POST /api/organizations': { ...halden, id: 9, name: 'Brightwater Mills' } })
    renderApp('/organizations')
    await screen.findByRole('link', { name: 'Halden Foods' })

    await user.click(screen.getByRole('button', { name: 'New organization' }))
    const dialog = await screen.findByRole('dialog', { name: 'New organization' })
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Brightwater Mills')
    await user.type(within(dialog).getByRole('combobox', { name: /Industry/ }), 'Fo')
    await user.click(await within(dialog).findByRole('option', { name: 'Food' }))
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Organization saved')).toBeInTheDocument()
    const created = calls.find((call) => call.method === 'POST')
    expect(created?.body).toEqual({ name: 'Brightwater Mills', website: '', industry: 'Food', notes: '' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('marks a missing name before saving, and the server’s messages after', async () => {
    const user = userEvent.setup()
    sampleApi({ 'POST /api/organizations': () => json(422, { errors: { name: 'That name is taken' } }) })
    renderApp('/organizations')
    await screen.findByRole('link', { name: 'Halden Foods' })

    await user.click(screen.getByRole('button', { name: 'New organization' }))
    const dialog = await screen.findByRole('dialog', { name: 'New organization' })
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('Enter a name')).toBeInTheDocument()
    expect(
      within(dialog).getByText("Couldn't save the organization. Check the fields marked below."),
    ).toBeInTheDocument()

    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Halden Foods')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('That name is taken')).toBeInTheDocument()
  })

  it('asks before deleting, saying what else goes, then deletes', async () => {
    const user = userEvent.setup()
    const calls = sampleApi({
      'GET /api/organizations/1/delete-preview': { name: 'Halden Foods', contacts: 1, deals: 2, activities: 3 },
      'DELETE /api/organizations/1': () => new Response(null, { status: 204 }),
    })
    renderApp('/organizations')
    await user.click(await screen.findByRole('button', { name: 'Delete Halden Foods' }))

    const dialog = await screen.findByRole('alertdialog', { name: 'Delete organization' })
    expect(
      await within(dialog).findByText(
        "Delete Halden Foods? This also deletes 1 contact, 2 deals and 3 activities. This can't be undone.",
      ),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('Organization deleted')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'DELETE' && call.path === '/api/organizations/1')).toBe(true)
  })

  it('offers to try again when the list fails to load', async () => {
    const user = userEvent.setup()
    let failures = 1
    sampleApi({
      'GET /api/organizations': () =>
        failures-- > 0 ? json(500, {}) : { items: [halden], total: 1, page: 1, page_size: 25 },
    })
    renderApp('/organizations')
    await user.click(await screen.findByRole('button', { name: 'try again' }))
    expect(await screen.findByRole('link', { name: 'Halden Foods' })).toBeInTheDocument()
  })
})

describe("an organization's page", () => {
  it('shows its details, sales figures, contacts and deals', async () => {
    sampleApi()
    renderApp('/organizations/1')
    expect(await screen.findByRole('heading', { name: 'Halden Foods' })).toBeInTheDocument()
    expect(screen.getByText('Prefers calls on Tuesdays')).toBeInTheDocument()
    expect(screen.getByText('2 deals in all')).toBeInTheDocument()
    expect(await screen.findByRole('table', { name: 'Contacts at Halden Foods' })).toHaveTextContent('Maya Chen')
    expect(await screen.findByRole('table', { name: 'Deals with Halden Foods' })).toHaveTextContent('Halden renewal')
  })

  it('shows None for details it has no value for', async () => {
    sampleApi()
    renderApp('/organizations/2')
    await screen.findByRole('heading', { name: 'Orrin Analytics' })
    expect(screen.getAllByText('None').length).toBeGreaterThanOrEqual(3)
  })

  it('saves only the fields that were changed', async () => {
    const user = userEvent.setup()
    const calls = sampleApi({ 'PATCH /api/organizations/1': { ...halden, notes: 'Call on Wednesdays' } })
    renderApp('/organizations/1')
    await user.click(await screen.findByRole('button', { name: 'Edit' }))

    const dialog = await screen.findByRole('dialog', { name: 'Edit organization' })
    const notes = within(dialog).getByRole('textbox', { name: /Notes/ })
    await waitFor(() => expect(notes).toHaveValue('Prefers calls on Tuesdays'))
    await user.clear(notes)
    await user.type(notes, 'Call on Wednesdays')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Organization saved')).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ notes: 'Call on Wednesdays' })
  })

  it('goes back to the list once it is deleted', async () => {
    const user = userEvent.setup()
    sampleApi({
      'GET /api/organizations/1/delete-preview': { name: 'Halden Foods', contacts: 0, deals: 0, activities: 0 },
      'DELETE /api/organizations/1': () => new Response(null, { status: 204 }),
    })
    renderApp('/organizations/1')
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete organization' })
    await within(dialog).findByText("Delete Halden Foods? This can't be undone.")
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('heading', { name: 'Organizations' })).toBeInTheDocument()
  })

  it('says so when the organization no longer exists', async () => {
    sampleApi()
    renderApp('/organizations/99')
    expect(await screen.findByRole('heading', { name: 'This record no longer exists' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to organizations' })).toHaveAttribute('href', '/organizations')
  })
})
