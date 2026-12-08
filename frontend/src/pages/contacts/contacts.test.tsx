import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Reply, fakeApi, type Request } from '../../test/fakeApi'
import {
  FAR_AHEAD,
  LONG_AGO,
  activityEntry,
  contact,
  contactPage,
  contactRow,
  stageChange,
  statusChange,
} from '../../test/data'
import { currentLocation, renderApp } from '../../test/render'

const ORG_OPTIONS = [
  { id: 1, name: 'Acme Robotics' },
  { id: 2, name: 'Birch School' },
]

describe('the contacts table', () => {
  it('shows contacts with their status, organization and details', async () => {
    fakeApi({
      'GET /contacts': contactPage([
        contactRow(),
        contactRow({
          id: 12,
          name: 'Lee Park',
          email: null,
          phone: null,
          job_title: null,
          status: 'customer',
          organization_id: null,
          organization_name: null,
        }),
      ]),
    })
    renderApp('/contacts')
    const table = await screen.findByRole('table', { name: 'Contacts' })
    const [, first, second] = within(table).getAllByRole('row')
    expect(within(first).getByRole('link', { name: 'Acme Robotics' })).toHaveAttribute('href', '/organizations/1')
    expect(within(first).getByText('Lead')).toBeInTheDocument()
    expect(within(first).getByText('(212) 555-0101')).toBeInTheDocument()
    expect(within(second).getByText('No organization')).toBeInTheDocument()
    expect(within(second).getByText('Customer')).toBeInTheDocument()
    expect(within(second).getAllByText('None')).toHaveLength(3)
  })

  it('filters by status, with each button’s count', async () => {
    const api = fakeApi({
      'GET /contacts': ({ params }: Request) =>
        params.get('status') === 'qualified' ? contactPage([]) : contactPage(),
    })
    const { user } = renderApp('/contacts')
    const filters = await screen.findByRole('group', { name: 'Filter by status' })
    await waitFor(() => expect(within(filters).getByRole('button', { name: /^All/ })).toHaveTextContent('All 70'))
    expect(within(filters).getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true')

    await user.click(within(filters).getByRole('button', { name: /^Qualified/ }))
    expect(await screen.findByText('No contacts match this filter.')).toBeInTheDocument()
    expect(currentLocation()).toBe('/contacts?status=qualified')
    expect(api.requests.some((r) => r.params.get('status') === 'qualified')).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Show all contacts' }))
    await waitFor(() => expect(currentLocation()).toBe('/contacts'))
  })
})

describe('the contact form', () => {
  it('adds a contact, picking an organization by searching', async () => {
    const api = fakeApi({
      'GET /contacts': contactPage(),
      'GET /organizations/options': ({ params }: Request) =>
        ORG_OPTIONS.filter((o) => o.name.toLowerCase().includes((params.get('q') ?? '').toLowerCase())),
      'POST /contacts': contact({ id: 99 }),
    })
    const { user } = renderApp('/contacts')
    await user.click(await screen.findByRole('button', { name: 'New contact' }))
    const dialog = await screen.findByRole('dialog', { name: 'New contact' })

    await user.type(within(dialog).getByRole('textbox', { name: 'Email' }), 'not an email')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('Enter a name.')).toBeInTheDocument()
    expect(within(dialog).getByText('Enter an email address like name@example.com.')).toBeInTheDocument()

    await user.type(within(dialog).getByRole('textbox', { name: /^Name/ }), 'Mia Chen')
    await user.clear(within(dialog).getByRole('textbox', { name: 'Email' }))
    await user.type(within(dialog).getByRole('textbox', { name: 'Email' }), 'mia@birch.example')
    await user.type(within(dialog).getByRole('textbox', { name: 'Phone' }), '555-0199')
    await user.type(within(dialog).getByRole('textbox', { name: 'Job title' }), 'Principal')
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Status' }), 'qualified')

    const picker = within(dialog).getByRole('button', { name: /^Organization/ })
    expect(picker).toHaveTextContent('No organization')
    await user.click(picker)
    const search = await screen.findByRole('combobox', { name: 'Search organizations' })
    await user.type(search, 'birch')
    await waitFor(() =>
      expect(
        within(screen.getByRole('listbox'))
          .getAllByRole('option')
          .map((o) => o.textContent),
      ).toEqual(['No organization', 'Birch School']),
    )
    await user.click(screen.getByRole('option', { name: 'Birch School' }))
    expect(picker).toHaveTextContent('Birch School')

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.sent('POST', '/contacts')).toHaveLength(1))
    expect(api.sent('POST', '/contacts')[0].body).toEqual({
      name: 'Mia Chen',
      email: 'mia@birch.example',
      phone: '555-0199',
      job_title: 'Principal',
      organization_id: 2,
      status: 'qualified',
    })
    expect(await screen.findByText('Contact saved.')).toBeInTheDocument()
  })

  it('edits a contact, clearing its organization, and shows a field error from the server', async () => {
    const api = fakeApi({
      'GET /contacts': contactPage(),
      'GET /contacts/11': contact(),
      'GET /organizations/options': ORG_OPTIONS,
      'PATCH /contacts/11': new Reply(422, { errors: { organization_id: 'That organization no longer exists.' } }),
    })
    const { user } = renderApp('/contacts')
    await user.click(await screen.findByRole('button', { name: 'Edit Dana Whitfield' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit contact' })
    const picker = within(dialog).getByRole('button', { name: /^Organization/ })
    await waitFor(() => expect(picker).toHaveTextContent('Acme Robotics'))

    await user.click(picker)
    await user.click(await screen.findByRole('option', { name: 'No organization' }))
    expect(picker).toHaveTextContent('No organization')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('That organization no longer exists.')).toBeInTheDocument()
    expect(picker).toHaveAttribute('data-invalid', 'true')
    expect(api.sent('PATCH', '/contacts/11')[0].body).toMatchObject({ organization_id: null })
  })

  it('picks the first match with Enter, even before the results arrive', async () => {
    let answer: ((value: unknown) => void) | undefined
    fakeApi({
      'GET /contacts': contactPage(),
      'GET /organizations/options': ({ params }: Request) =>
        params.get('q') ? new Promise((resolve) => (answer = resolve)) : ORG_OPTIONS,
    })
    const { user } = renderApp('/contacts')
    await user.click(await screen.findByRole('button', { name: 'New contact' }))
    const dialog = await screen.findByRole('dialog')
    const picker = within(dialog).getByRole('button', { name: /^Organization/ })
    await user.click(picker)
    const search = await screen.findByRole('combobox', { name: 'Search organizations' })
    await screen.findByRole('option', { name: 'Acme Robotics' })

    await user.type(search, 'bir')
    await user.keyboard('{Enter}')
    // Still open: Enter waits for the results for "bir".
    expect(screen.getByRole('combobox', { name: 'Search organizations' })).toBeInTheDocument()
    await waitFor(() => expect(answer).toBeDefined())
    answer?.([ORG_OPTIONS[1]])
    await waitFor(() => expect(picker).toHaveTextContent('Birch School'))
  })

  it('says when a search finds no organizations', async () => {
    fakeApi({ 'GET /contacts': contactPage(), 'GET /organizations/options': [] })
    const { user } = renderApp('/contacts')
    await user.click(await screen.findByRole('button', { name: 'New contact' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /^Organization/ }))
    await user.type(await screen.findByRole('combobox', { name: 'Search organizations' }), 'nothing')
    expect(await screen.findByText('No matches.')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByRole('combobox', { name: 'Search organizations' })).not.toBeInTheDocument(),
    )
  })
})

describe('deleting a contact', () => {
  it('says what happens to their activities and deals', async () => {
    fakeApi({
      'GET /contacts': contactPage([contactRow(), contactRow({ id: 12, name: 'Lee Park' })]),
      'GET /contacts/11/delete-impact': { activities: 1, deals: 1 },
      'GET /contacts/12/delete-impact': { activities: 4, deals: 2 },
    })
    const { user } = renderApp('/contacts')
    await user.click(await screen.findByRole('button', { name: 'Delete Dana Whitfield' }))
    expect(
      await screen.findByText(
        "The 1 activity logged on this contact will be deleted. The 1 deal where Dana Whitfield is the main contact will be kept, with no main contact. This can't be undone.",
      ),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await user.click(screen.getByRole('button', { name: 'Delete Lee Park' }))
    expect(
      await screen.findByText(
        "The 4 activities logged on this contact will be deleted. The 2 deals where Lee Park is the main contact will be kept, with no main contact. This can't be undone.",
      ),
    ).toBeInTheDocument()
  })
})

describe('the contact page', () => {
  const timeline = (items = [activityEntry()], total = items.length) => ({ items, total })

  it('shows their details, deals and timeline', async () => {
    fakeApi({
      'GET /contacts/11': contact(),
      'GET /contacts/11/timeline': timeline([
        activityEntry({ follow_up_date: LONG_AGO, done: false }),
        activityEntry({ id: 32, type: 'email', follow_up_date: FAR_AHEAD, deal: null, description: null }),
        activityEntry({ id: 33, type: 'note', follow_up_date: LONG_AGO, done: true }),
        stageChange(),
        statusChange(),
        statusChange({ id: 52, deal: { id: null, name: 'A deleted deal' } }),
      ]),
    })
    renderApp('/contacts/11')

    expect(await screen.findByRole('heading', { level: 1, name: 'Dana Whitfield' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'dana@acme.example' })).toHaveAttribute('href', 'mailto:dana@acme.example')
    expect(screen.getByRole('heading', { name: 'Deals as main contact (2)' })).toBeInTheDocument()
    expect(screen.getAllByText('No organization').length).toBeGreaterThan(0)

    const entries = await screen.findByRole('list', { name: 'Timeline entries' })
    expect(within(entries).getAllByRole('listitem')).toHaveLength(6)
    expect(within(entries).getByText('Overdue since Jan 15, 2020')).toBeInTheDocument()
    expect(within(entries).getByText('Follow up by Jun 30, 2099')).toBeInTheDocument()
    expect(within(entries).getByText('Done')).toBeInTheDocument()
    expect(within(entries).getByText('Moved from Qualified to Proposal')).toBeInTheDocument()
    expect(within(entries).getAllByText(/Became a customer when/)).toHaveLength(2)
    expect(within(entries).getByText('A deleted deal')).toBeInTheDocument()
    expect(within(entries).getAllByText('On deal:')).toHaveLength(2)
    expect(within(entries).getAllByRole('button', { name: /^Mark done/ })).toHaveLength(2)
  })

  it('shows missing details plainly', async () => {
    fakeApi({
      'GET /contacts/11': contact({
        email: null,
        phone: null,
        job_title: null,
        organization_id: null,
        organization_name: null,
        deals: [],
      }),
      'GET /contacts/11/timeline': timeline([]),
    })
    renderApp('/contacts/11')
    expect(await screen.findByText('Nothing has happened yet.')).toBeInTheDocument()
    expect(screen.getAllByText('None')).toHaveLength(3)
    expect(screen.getByText('No deals yet.')).toBeInTheDocument()
  })

  it('logs an activity, checking the description first', async () => {
    const api = fakeApi({
      'GET /contacts/11': contact(),
      'GET /contacts/11/timeline': timeline([]),
      'POST /activities': { id: 40 },
    })
    const { user } = renderApp('/contacts/11')
    const form = await screen.findByRole('form', { name: 'Log activity' })

    await user.click(within(form).getByRole('button', { name: 'Log activity' }))
    expect(await within(form).findByText('Enter a description.')).toBeInTheDocument()

    await user.click(within(form).getByRole('radio', { name: 'Email' }))
    await user.type(within(form).getByRole('textbox', { name: /^Description/ }), 'Sent the brochure.')
    await user.type(within(form).getByLabelText('Follow-up date'), '2099-01-02')
    await user.click(within(form).getByRole('button', { name: 'Log activity' }))

    await waitFor(() => expect(api.sent('POST', '/activities')).toHaveLength(1))
    expect(api.sent('POST', '/activities')[0].body).toMatchObject({
      contact_id: 11,
      type: 'email',
      description: 'Sent the brochure.',
      follow_up_date: '2099-01-02',
    })
    expect(await screen.findByText('Activity logged.')).toBeInTheDocument()
    await waitFor(() => expect(within(form).getByRole('textbox', { name: /^Description/ })).toHaveValue(''))
  })

  it('shows the server’s error when logging fails', async () => {
    fakeApi({
      'GET /contacts/11': contact(),
      'GET /contacts/11/timeline': timeline([]),
      'POST /activities': new Reply(422, { errors: { occurred_at: "That's in the future." } }),
    })
    const { user } = renderApp('/contacts/11')
    const form = await screen.findByRole('form', { name: 'Log activity' })
    await user.type(within(form).getByRole('textbox', { name: /^Description/ }), 'Call')
    await user.click(within(form).getByRole('button', { name: 'Log activity' }))
    expect(await within(form).findByText("That's in the future.")).toBeInTheDocument()
  })

  it('marks a follow-up done, and says when that fails', async () => {
    const api = fakeApi({
      'GET /contacts/11': contact(),
      'GET /contacts/11/timeline': timeline([
        activityEntry({ follow_up_date: FAR_AHEAD }),
        activityEntry({ id: 34, follow_up_date: FAR_AHEAD, description: 'Second' }),
      ]),
      'PATCH /activities/31': { id: 31 },
      'PATCH /activities/34': new Reply(500, { detail: 'Locked.' }),
    })
    const { user } = renderApp('/contacts/11')
    await user.click(await screen.findByRole('button', { name: 'Mark done: Talked through the quote.' }))
    expect(await screen.findByText('Follow-up marked done.')).toBeInTheDocument()
    expect(api.sent('PATCH', '/activities/31')[0].body).toEqual({ done: true })

    await user.click(screen.getByRole('button', { name: 'Mark done: Second' }))
    expect(await screen.findByText("Couldn't mark it done. Locked.")).toBeInTheDocument()
  })

  it('edits an activity, with Follow-up done only once there is a date', async () => {
    const api = fakeApi({
      'GET /contacts/11': contact(),
      'GET /contacts/11/timeline': timeline([activityEntry()]),
      'PATCH /activities/31': { id: 31 },
    })
    const { user } = renderApp('/contacts/11')
    await user.click(await screen.findByRole('button', { name: 'Edit activity: Talked through the quote.' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit activity' })
    const done = within(dialog).getByRole('checkbox', { name: /Follow-up done/ })
    await waitFor(() => expect(done).toBeDisabled())
    expect(within(dialog).getByText('(add a follow-up date first)')).toBeInTheDocument()

    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Type' }), 'note')
    await user.type(within(dialog).getByLabelText('Follow-up date'), '2099-02-03')
    await waitFor(() => expect(done).toBeEnabled())
    await user.click(done)
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(api.sent('PATCH', '/activities/31')).toHaveLength(1))
    expect(api.sent('PATCH', '/activities/31')[0].body).toMatchObject({
      type: 'note',
      follow_up_date: '2099-02-03',
      done: true,
    })
    expect(await screen.findByText('Activity saved.')).toBeInTheDocument()
  })

  it('shows a server error when editing an activity fails', async () => {
    fakeApi({
      'GET /contacts/11': contact(),
      'GET /contacts/11/timeline': timeline([activityEntry({ follow_up_date: FAR_AHEAD, done: true })]),
      'PATCH /activities/31': new Reply(422, { errors: { description: 'Too long.' } }),
    })
    const { user } = renderApp('/contacts/11')
    await user.click(await screen.findByRole('button', { name: 'Edit activity: Talked through the quote.' }))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByRole('checkbox', { name: /Follow-up done/ })).toBeChecked())
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('Too long.')).toBeInTheDocument()
  })

  it('deletes an activity', async () => {
    const api = fakeApi({
      'GET /contacts/11': contact(),
      'GET /contacts/11/timeline': timeline([activityEntry({ description: null })]),
      'DELETE /activities/31': undefined,
    })
    const { user } = renderApp('/contacts/11')
    await user.click(await screen.findByRole('button', { name: 'Delete activity: activity' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete this activity?' })
    expect(within(dialog).getByText("This can't be undone.")).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Activity deleted.')).toBeInTheDocument()
    expect(api.sent('DELETE', '/activities/31')).toHaveLength(1)
  })

  it('loads older entries 50 at a time', async () => {
    const first = Array.from({ length: 50 }, (_, i) => activityEntry({ id: 100 + i, description: `Entry ${i}` }))
    const api = fakeApi({
      'GET /contacts/11': contact(),
      'GET /contacts/11/timeline': ({ params }: Request) =>
        params.get('offset') === '0'
          ? timeline(first, 51)
          : timeline([activityEntry({ id: 200, description: 'The oldest' })], 51),
    })
    const { user } = renderApp('/contacts/11')
    expect(await screen.findByText('Showing 50 of 51')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Show older' }))
    expect(await screen.findByText('The oldest')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show older' })).not.toBeInTheDocument()
    expect(api.requests.some((r) => r.params.get('offset') === '50')).toBe(true)
  })

  it('goes back to the list after a delete', async () => {
    fakeApi({
      'GET /contacts/11': contact(),
      'GET /contacts/11/timeline': timeline([]),
      'GET /contacts/11/delete-impact': { activities: 0, deals: 0 },
      'DELETE /contacts/11': undefined,
      'GET /contacts': contactPage([]),
    })
    const { user } = renderApp('/contacts/11')
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(await screen.findByText("This can't be undone.")).toBeInTheDocument()
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(currentLocation()).toBe('/contacts'))
  })

  it('says when the contact does not exist or could not be loaded', async () => {
    fakeApi({ 'GET /contacts/11': new Reply(404) })
    renderApp('/contacts/11')
    expect(await screen.findByRole('heading', { name: "This contact doesn't exist" })).toBeInTheDocument()
  })

  it('says when it could not be loaded', async () => {
    fakeApi({ 'GET /contacts/11': new Reply(500) })
    renderApp('/contacts/11')
    expect(await screen.findByText("Couldn't load the contact.")).toBeInTheDocument()
  })
})
