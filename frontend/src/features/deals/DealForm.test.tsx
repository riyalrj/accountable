import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi, page, renderWithProviders } from '../../test/helpers'
import { DealForm } from './DealForm'

const organizations = [
  { id: 1, name: 'Halden Foods', website: null, industry: null, contact_count: 2, open_deal_count: 0, open_value: 0 },
  {
    id: 2,
    name: 'Orrin Analytics',
    website: null,
    industry: null,
    contact_count: 1,
    open_deal_count: 0,
    open_value: 0,
  },
]

const contact = (id: number, name: string, organizationId: number) => ({
  id,
  name,
  email: null,
  phone: null,
  job_title: null,
  status: 'lead',
  organization: { id: organizationId, name: organizationId === 1 ? 'Halden Foods' : 'Orrin Analytics' },
})

const allContacts = [contact(7, 'Maya Chen', 1), contact(8, 'Ben Achterberg', 1), contact(9, 'Priya Natarajan', 2)]

describe('DealForm', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('disables the main contact until an organization is chosen, then offers only its contacts', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      'GET /api/organizations': (url: URL) => {
        const q = (url.searchParams.get('q') ?? '').toLowerCase()
        return page(organizations.filter((o) => o.name.toLowerCase().includes(q)))
      },
      'GET /api/contacts': (url: URL) => {
        const org = Number(url.searchParams.get('organization_id'))
        return page(allContacts.filter((c) => c.organization.id === org))
      },
    })
    renderWithProviders(<DealForm open onOpenChange={() => {}} />)

    const mainContact = await screen.findByRole('combobox', { name: /Main contact/ })
    expect(mainContact).toBeDisabled()
    expect(screen.getByText('Choose an organization first')).toBeInTheDocument()

    const organization = screen.getByRole('combobox', { name: 'Organization' })
    await user.click(organization)
    await user.type(organization, 'hald')
    await user.click(await screen.findByRole('option', { name: 'Halden Foods' }))
    expect(organization).toHaveValue('Halden Foods')

    await waitFor(() => expect(mainContact).toBeEnabled())
    await user.click(mainContact)
    const list = await screen.findByRole('listbox', { name: /Main contact/ })
    await waitFor(() =>
      expect(
        within(list)
          .getAllByRole('option')
          .map((o) => o.textContent),
      ).toEqual(['Maya Chen', 'Ben Achterberg']),
    )
    expect(within(list).queryByRole('option', { name: 'Priya Natarajan' })).not.toBeInTheDocument()

    const contactCalls = calls.filter((call) => call.path === '/api/contacts')
    expect(contactCalls.length).toBeGreaterThan(0)
    expect(contactCalls.every((call) => call.params.get('organization_id') === '1')).toBe(true)
  })

  it('starts a new deal at New, 10% and 30 days from today', async () => {
    mockApi({})
    renderWithProviders(<DealForm open onOpenChange={() => {}} />)
    expect(await screen.findByLabelText('Probability (%)')).toHaveValue('10')
    expect(screen.getByLabelText('Close date')).toHaveValue('2026-12-29')
    expect(screen.getByRole('combobox', { name: 'Stage' })).toHaveTextContent('New')
  })

  it('shows messages beside the fields when required ones are missing', async () => {
    const user = userEvent.setup()
    const calls = mockApi({})
    renderWithProviders(<DealForm open onOpenChange={() => {}} />)
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Enter a name')).toBeInTheDocument()
    expect(screen.getByText('Choose an organization')).toBeInTheDocument()
    expect(screen.getByText('Enter a value')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'POST')).toBe(false)
  })
})
