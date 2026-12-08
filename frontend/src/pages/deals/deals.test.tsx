import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Reply, fakeApi, type Request } from '../../test/fakeApi'
import { LONG_AGO, activityEntry, deal, dealDetails, stageChange } from '../../test/data'
import { currentLocation, renderApp } from '../../test/render'

const page = (items = [deal()], total = items.length) => ({ items, total })
const ORG_OPTIONS = [
  { id: 1, name: 'Acme Robotics' },
  { id: 2, name: 'Birch School' },
]
const CONTACT_OPTIONS = [
  { id: 11, name: 'Dana Whitfield', organization_id: 1, organization_name: 'Acme Robotics' },
  { id: 13, name: 'Sam Ortiz', organization_id: null, organization_name: null },
]

describe('the deals table', () => {
  it('shows deals with their organization, contact, stage and close date', async () => {
    fakeApi({
      'GET /deals': page([
        deal(),
        deal({
          id: 22,
          name: 'Spares',
          organization_id: null,
          organization_name: null,
          contact_id: null,
          contact_name: null,
          is_late: true,
          close_date: LONG_AGO,
          stage: 'won',
        }),
      ]),
    })
    renderApp('/deals')
    const table = await screen.findByRole('table', { name: 'Deals' })
    const [, first, second] = within(table).getAllByRole('row')
    expect(within(first).getByRole('link', { name: 'Dana Whitfield' })).toHaveAttribute('href', '/contacts/11')
    expect(within(first).getByText('Proposal')).toBeInTheDocument()
    expect(within(first).getByText('$48,000')).toBeInTheDocument()
    expect(within(first).getByText('50%')).toBeInTheDocument()
    expect(within(second).getByText('No organization')).toBeInTheDocument()
    expect(within(second).getByText('No main contact')).toBeInTheDocument()
    expect(within(second).getByText('Late')).toBeInTheDocument()
    expect(within(second).getByText('Jan 15, 2020')).toBeInTheDocument()
  })

  it('filters by stage and by late deals, and clears both', async () => {
    const api = fakeApi({
      'GET /deals': ({ params }: Request) => (params.get('late') ? page([]) : page()),
    })
    const { user } = renderApp('/deals')
    await screen.findByRole('table')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Stage' }), 'won')
    await waitFor(() => expect(currentLocation()).toBe('/deals?stage=won'))
    await user.click(screen.getByRole('button', { name: 'Late only' }))
    expect(await screen.findByText('No deals match this filter.')).toBeInTheDocument()
    expect(currentLocation()).toBe('/deals?stage=won&late=true')
    expect(api.requests.some((r) => r.params.get('late') === 'true' && r.params.get('stage') === 'won')).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Show all deals' }))
    await waitFor(() => expect(currentLocation()).toBe('/deals'))
  })

  it('starts on the late deals when the address asks', async () => {
    fakeApi({ 'GET /deals': page() })
    renderApp('/deals?late=true')
    expect(await screen.findByRole('button', { name: 'Late only' })).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('the deal form', () => {
  it('adds a deal, checking the required fields first', async () => {
    const api = fakeApi({
      'GET /deals': page(),
      'GET /organizations/options': ORG_OPTIONS,
      'GET /contacts/options': CONTACT_OPTIONS,
      'POST /deals': dealDetails({ id: 90 }),
    })
    const { user } = renderApp('/deals')
    await user.click(await screen.findByRole('button', { name: 'New deal' }))
    const dialog = await screen.findByRole('dialog', { name: 'New deal' })
    expect(within(dialog).getByRole('textbox', { name: /^Probability/ })).toHaveValue('10')

    await user.type(within(dialog).getByRole('textbox', { name: 'Value (USD)' }), '12.5')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('Enter a name.')).toBeInTheDocument()
    expect(within(dialog).getByText('Choose an organization.')).toBeInTheDocument()
    expect(within(dialog).getByText('Enter a whole number of dollars.')).toBeInTheDocument()

    await user.type(within(dialog).getByRole('textbox', { name: /^Name/ }), 'Birch laptops')
    await user.clear(within(dialog).getByRole('textbox', { name: 'Value (USD)' }))
    await user.type(within(dialog).getByRole('textbox', { name: 'Value (USD)' }), '64000')

    await user.click(within(dialog).getByRole('button', { name: /^Organization/ }))
    await user.click(await screen.findByRole('option', { name: 'Birch School' }))
    await user.click(within(dialog).getByRole('button', { name: /^Main contact/ }))
    expect(await screen.findByRole('option', { name: /Sam Ortiz/ })).toHaveTextContent('No organization')
    await user.click(screen.getByRole('option', { name: /Sam Ortiz/ }))
    expect(api.requests.some((r) => r.path === '/contacts/options' && r.params.get('organization_id') === '2')).toBe(
      true,
    )

    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Stage' }), 'negotiation')
    expect(within(dialog).getByRole('textbox', { name: /^Probability/ })).toHaveValue('75')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(api.sent('POST', '/deals')).toHaveLength(1))
    expect(api.sent('POST', '/deals')[0].body).toMatchObject({
      name: 'Birch laptops',
      organization_id: 2,
      contact_id: 13,
      stage: 'negotiation',
      value: 64000,
      probability: 75,
    })
    expect(await screen.findByText('Deal saved.')).toBeInTheDocument()
  })

  it('checks the probability, and sets today’s date for a won deal', async () => {
    fakeApi({ 'GET /deals': page(), 'GET /organizations/options': ORG_OPTIONS })
    const { user } = renderApp('/deals')
    await user.click(await screen.findByRole('button', { name: 'New deal' }))
    const dialog = await screen.findByRole('dialog')
    const probability = within(dialog).getByRole('textbox', { name: /^Probability/ })
    await user.clear(probability)
    await user.type(probability, '150')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('Enter a probability from 0 to 100.')).toBeInTheDocument()

    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Stage' }), 'won')
    await waitFor(() => expect(probability).toHaveValue('100'))
    const today = new Date()
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    expect(within(dialog).getByLabelText(/^Close date/)).toHaveValue(iso)
  })

  it('edits a deal, keeping its organization required', async () => {
    const api = fakeApi({
      'GET /deals': page(),
      'GET /deals/21': dealDetails(),
      'GET /organizations/options': ORG_OPTIONS,
      'GET /contacts/options': CONTACT_OPTIONS,
      'PATCH /deals/21': new Reply(422, { errors: { contact_id: 'That contact no longer exists.' } }),
    })
    const { user } = renderApp('/deals')
    await user.click(await screen.findByRole('button', { name: 'Edit Acme line 3 retrofit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit deal' })
    await waitFor(() =>
      expect(within(dialog).getByRole('textbox', { name: /^Name/ })).toHaveValue('Acme line 3 retrofit'),
    )
    expect(within(dialog).getByRole('button', { name: /^Organization/ })).toHaveTextContent('Acme Robotics')
    expect(within(dialog).getByRole('button', { name: /^Main contact/ })).toHaveTextContent('Dana Whitfield')

    await user.click(within(dialog).getByRole('button', { name: /^Main contact/ }))
    await user.click(await screen.findByRole('option', { name: 'No main contact' }))
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('That contact no longer exists.')).toBeInTheDocument()
    expect(api.sent('PATCH', '/deals/21')[0].body).toMatchObject({ contact_id: null, organization_id: 1 })
  })

  it('lets a deal without an organization stay without one', async () => {
    const api = fakeApi({
      'GET /deals': page(),
      'GET /deals/21': dealDetails({ organization_id: null, organization_name: null }),
      'GET /organizations/options': ORG_OPTIONS,
      'PATCH /deals/21': dealDetails(),
    })
    const { user } = renderApp('/deals')
    await user.click(await screen.findByRole('button', { name: 'Edit Acme line 3 retrofit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit deal' })
    await waitFor(() =>
      expect(within(dialog).getByRole('textbox', { name: /^Name/ })).toHaveValue('Acme line 3 retrofit'),
    )
    expect(within(dialog).getByRole('button', { name: /^Organization/ })).toHaveTextContent('No organization')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.sent('PATCH', '/deals/21')).toHaveLength(1))
    expect(api.sent('PATCH', '/deals/21')[0].body).toMatchObject({ organization_id: null })
  })

  it('says what deleting a deal deletes with it', async () => {
    fakeApi({
      'GET /deals': page([deal(), deal({ id: 22, name: 'Spares' })]),
      'GET /deals/21/delete-impact': { activities: 2, stage_changes: 1 },
      'GET /deals/22/delete-impact': { activities: 0, stage_changes: 0 },
    })
    const { user } = renderApp('/deals')
    await user.click(await screen.findByRole('button', { name: 'Delete Acme line 3 retrofit' }))
    expect(
      await screen.findByText("Its 2 activities and 1 stage change will be deleted too. This can't be undone."),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(screen.getByRole('button', { name: 'Delete Spares' }))
    expect(await screen.findByText("This can't be undone.")).toBeInTheDocument()
  })
})

describe('the deal page', () => {
  it('shows the deal’s details and timeline', async () => {
    fakeApi({
      'GET /deals/21': dealDetails({ is_late: true, close_date: LONG_AGO }),
      'GET /deals/21/timeline': { items: [activityEntry(), stageChange({ to: 'mystery' })], total: 2 },
    })
    renderApp('/deals/21')
    expect(await screen.findByRole('heading', { level: 1, name: 'Acme line 3 retrofit' })).toBeInTheDocument()
    expect(screen.getAllByText('$48,000')).toHaveLength(2)
    expect(screen.getByText('$24,000')).toBeInTheDocument()
    expect(screen.getAllByText('Late')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Acme Robotics' })).toHaveAttribute('href', '/organizations/1')
    expect(screen.getByRole('link', { name: 'Dana Whitfield' })).toHaveAttribute('href', '/contacts/11')
    const entries = await screen.findByRole('list', { name: 'Timeline entries' })
    expect(within(entries).getByText('Call')).toBeInTheDocument()
    expect(within(entries).queryByText('On deal:')).not.toBeInTheDocument()
  })

  it('shows a deal with no organization or contact', async () => {
    fakeApi({
      'GET /deals/21': dealDetails({
        organization_id: null,
        organization_name: null,
        contact_id: null,
        contact_name: null,
      }),
      'GET /deals/21/timeline': { items: [], total: 0 },
    })
    renderApp('/deals/21')
    expect(await screen.findByText('No main contact')).toBeInTheDocument()
    expect(screen.getAllByText('No organization')).toHaveLength(2)
  })

  it('goes back to the list after a delete', async () => {
    fakeApi({
      'GET /deals/21': dealDetails(),
      'GET /deals/21/timeline': { items: [], total: 0 },
      'GET /deals/21/delete-impact': { activities: 1, stage_changes: 0 },
      'DELETE /deals/21': undefined,
      'GET /deals': page([]),
    })
    const { user } = renderApp('/deals/21')
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(await screen.findByText("Its 1 activity will be deleted too. This can't be undone.")).toBeInTheDocument()
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(currentLocation()).toBe('/deals'))
    expect(await screen.findByText('Deal deleted.')).toBeInTheDocument()
  })

  it('says when the deal does not exist', async () => {
    fakeApi({ 'GET /deals/21': new Reply(404) })
    renderApp('/deals/21')
    expect(await screen.findByRole('heading', { name: "This deal doesn't exist" })).toBeInTheDocument()
  })

  it('says when it could not be loaded', async () => {
    fakeApi({ 'GET /deals/21': new Reply(500) })
    renderApp('/deals/21')
    expect(await screen.findByText("Couldn't load the deal.")).toBeInTheDocument()
  })
})
