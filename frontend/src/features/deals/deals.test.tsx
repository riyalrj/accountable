import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '../../test/helpers'
import { renewal, sampleApi } from '../../test/sampleData'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the deals list', () => {
  it('shows each deal with its stage, value and whether it is late', async () => {
    sampleApi()
    renderApp('/deals')
    const table = await screen.findByRole('table', { name: 'Deals' })
    const renewalRow = (await within(table).findByRole('link', { name: 'Halden renewal' })).closest('tr')!
    expect(renewalRow).toHaveTextContent('Proposal')
    expect(renewalRow).toHaveTextContent('$48,000')
    expect(within(renewalRow).getByRole('link', { name: 'Maya Chen' })).toHaveAttribute('href', '/contacts/7')
    const pilotRow = within(table).getByRole('link', { name: 'Orrin pilot' }).closest('tr')!
    expect(pilotRow).toHaveTextContent('Late')
  })

  it('shows only late deals when asked', async () => {
    const user = userEvent.setup()
    const calls = sampleApi()
    renderApp('/deals')
    await screen.findByRole('link', { name: 'Halden renewal' })
    await user.click(screen.getByRole('switch', { name: 'Late only' }))
    await waitFor(() =>
      expect(calls.some((call) => call.path === '/api/deals' && call.params.get('late') === 'true')).toBe(true),
    )
    expect(screen.getByRole('switch', { name: 'Late only' })).toBeChecked()
  })

  it('filters by stage, and goes back to every stage', async () => {
    const user = userEvent.setup()
    const calls = sampleApi()
    renderApp('/deals')
    await screen.findByRole('link', { name: 'Halden renewal' })

    await user.click(screen.getByRole('combobox', { name: 'Stage filter' }))
    await user.click(await screen.findByRole('option', { name: 'Negotiation' }))
    await waitFor(() =>
      expect(calls.some((call) => call.path === '/api/deals' && call.params.get('stage') === 'negotiation')).toBe(true),
    )

    await user.click(screen.getByRole('combobox', { name: 'Stage filter' }))
    await user.click(await screen.findByRole('option', { name: 'All stages' }))
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Stage filter' })).toHaveTextContent('All stages'))
  })

  it('adds a deal, with the stage setting its probability', async () => {
    const user = userEvent.setup()
    const calls = sampleApi({ 'POST /api/deals': { ...renewal, id: 12, name: 'Halden expansion' } })
    renderApp('/deals')
    await screen.findByRole('link', { name: 'Halden renewal' })

    await user.click(screen.getByRole('button', { name: 'New deal' }))
    const dialog = await screen.findByRole('dialog', { name: 'New deal' })
    await user.type(await within(dialog).findByRole('textbox', { name: 'Name' }), 'Halden expansion')
    await user.click(within(dialog).getByRole('combobox', { name: /^Organization/ }))
    await user.click(await within(dialog).findByRole('option', { name: 'Halden Foods' }))
    await user.click(within(dialog).getByRole('combobox', { name: 'Stage' }))
    await user.click(await screen.findByRole('option', { name: 'Proposal' }))
    expect(within(dialog).getByRole('textbox', { name: 'Probability (%)' })).toHaveValue('50')
    await user.type(within(dialog).getByRole('textbox', { name: 'Value in US dollars' }), '20000')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Deal saved')).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({
      name: 'Halden expansion',
      organization_id: 1,
      stage: 'proposal',
      probability: 50,
      value: 20000,
    })
  })

  it('needs an organization and a value before saving', async () => {
    const user = userEvent.setup()
    sampleApi()
    renderApp('/deals')
    await screen.findByRole('link', { name: 'Halden renewal' })
    await user.click(screen.getByRole('button', { name: 'New deal' }))
    const dialog = await screen.findByRole('dialog', { name: 'New deal' })
    await user.click(await within(dialog).findByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('Choose an organization')).toBeInTheDocument()
    expect(within(dialog).getByText('Enter a value')).toBeInTheDocument()
    expect(within(dialog).getByText("Couldn't save the deal. Check the fields marked below.")).toBeInTheDocument()
  })

  it('deletes a deal from its row', async () => {
    const user = userEvent.setup()
    const calls = sampleApi({
      'GET /api/deals/4/delete-preview': { name: 'Orrin pilot', activities: 1 },
      'DELETE /api/deals/4': () => new Response(null, { status: 204 }),
    })
    renderApp('/deals')
    await user.click(await screen.findByRole('button', { name: 'Delete Orrin pilot' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete deal' })
    await within(dialog).findByText('Delete Orrin pilot? This also deletes 1 activity.')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Deal deleted')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'DELETE' && call.path === '/api/deals/4')).toBe(true)
  })
})

describe("a deal's page", () => {
  it('shows its details and its timeline', async () => {
    sampleApi()
    renderApp('/deals/3')
    expect(await screen.findByRole('heading', { name: 'Halden renewal' })).toBeInTheDocument()
    expect(screen.getByText('$24,000')).toBeInTheDocument()
    expect(screen.getByText('Dec 15, 2026')).toBeInTheDocument()
    const timeline = await screen.findByRole('list', { name: 'Timeline entries' })
    expect(timeline).toHaveTextContent('Sent the revised pricing')
    expect(timeline).toHaveTextContent('Created at Qualified')
  })

  it('marks a late deal as late', async () => {
    sampleApi()
    renderApp('/deals/4')
    await screen.findByRole('heading', { name: 'Orrin pilot' })
    expect(screen.getAllByText('Late').length).toBeGreaterThanOrEqual(2)
  })

  it('logs an activity on the deal', async () => {
    const user = userEvent.setup()
    const calls = sampleApi({ 'POST /api/activities': { id: 50 } })
    renderApp('/deals/3')
    await user.click(await screen.findByRole('button', { name: 'Log activity' }))
    const dialog = await screen.findByRole('dialog', { name: 'Log activity' })
    await user.type(within(dialog).getByRole('textbox', { name: 'Description' }), 'Agreed the start date')
    await user.type(within(dialog).getByLabelText(/Follow-up date/), '2026-12-10')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Done' }))
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Activity logged')).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({
      type: 'note',
      description: 'Agreed the start date',
      follow_up_date: '2026-12-10',
      done: true,
      deal_id: 3,
    })
  })

  it('needs a description before logging an activity', async () => {
    const user = userEvent.setup()
    sampleApi()
    renderApp('/deals/3')
    await user.click(await screen.findByRole('button', { name: 'Log activity' }))
    const dialog = await screen.findByRole('dialog', { name: 'Log activity' })
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('Enter a description')).toBeInTheDocument()
  })

  it('edits an activity on its timeline', async () => {
    const user = userEvent.setup()
    const calls = sampleApi({ 'PATCH /api/activities/22': { id: 22 } })
    renderApp('/deals/3')
    await user.click(await screen.findByRole('button', { name: 'Edit email: Sent the revised pricing' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit activity' })
    const description = within(dialog).getByRole('textbox', { name: 'Description' })
    expect(description).toHaveValue('Sent the revised pricing')
    await user.type(description, ' again')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Activity saved')).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'PATCH')?.body).toMatchObject({
      type: 'email',
      description: 'Sent the revised pricing again',
      occurred_at: '2026-11-24T15:30',
    })
  })

  it('deletes an activity from its timeline', async () => {
    const user = userEvent.setup()
    const calls = sampleApi({ 'DELETE /api/activities/22': () => new Response(null, { status: 204 }) })
    renderApp('/deals/3')
    await user.click(await screen.findByRole('button', { name: 'Delete email: Sent the revised pricing' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete activity' })
    expect(within(dialog).getByText('Delete this email from Nov 24, 2026?')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Activity deleted')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'DELETE' && call.path === '/api/activities/22')).toBe(true)
  })

  it('edits the deal, sending only what changed', async () => {
    const user = userEvent.setup()
    const calls = sampleApi({ 'PATCH /api/deals/3': { ...renewal, name: 'Halden renewal 2027' } })
    renderApp('/deals/3')
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit deal' })
    const name = await within(dialog).findByRole('textbox', { name: 'Name' })
    await waitFor(() => expect(name).toHaveValue('Halden renewal'))
    await user.type(name, ' 2027')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Deal saved')).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ name: 'Halden renewal 2027' })
  })

  it('goes back to the list once it is deleted', async () => {
    const user = userEvent.setup()
    sampleApi({
      'GET /api/deals/3/delete-preview': { name: 'Halden renewal', activities: 0 },
      'DELETE /api/deals/3': () => new Response(null, { status: 204 }),
    })
    renderApp('/deals/3')
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete deal' })
    await within(dialog).findByText('Delete Halden renewal?')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('heading', { name: 'Deals' })).toBeInTheDocument()
  })

  it('says so when the deal no longer exists', async () => {
    sampleApi()
    renderApp('/deals/99')
    expect(await screen.findByRole('link', { name: 'Back to deals' })).toHaveAttribute('href', '/deals')
  })
})
