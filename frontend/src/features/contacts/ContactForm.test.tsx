import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi, page, renderWithProviders } from '../../test/helpers'
import { ContactForm } from './ContactForm'

const maya = {
  id: 7,
  name: 'Maya Chen',
  email: 'maya@haldenfoods.example.com',
  phone: null,
  job_title: 'Head of Operations',
  status: 'customer',
  organization: { id: 1, name: 'Halden Foods' },
  created_at: '2026-01-01T09:00:00',
  updated_at: '2026-01-01T09:00:00',
}

const organizations = [
  { id: 1, name: 'Halden Foods', website: null, industry: null, contact_count: 1, open_deal_count: 2, open_value: 0 },
  {
    id: 2,
    name: 'Orrin Analytics',
    website: null,
    industry: null,
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
  },
]

const WARNING = 'Maya Chen is the main contact on 2 deals at Halden Foods. Saving removes them from those deals.'

function setup() {
  return mockApi({
    'GET /api/contacts/7': maya,
    'GET /api/organizations': page(organizations),
    'GET /api/deals': (url: URL) => {
      expect(url.searchParams.get('contact_id')).toBe('7')
      return page([], 2)
    },
    'PATCH /api/contacts/7': { ...maya, organization: { id: 2, name: 'Orrin Analytics' } },
  })
}

describe('ContactForm', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('warns before saving when the organization changes', async () => {
    const user = userEvent.setup()
    const calls = setup()
    renderWithProviders(<ContactForm open onOpenChange={() => {}} contactId={7} />)

    const organization = await screen.findByRole('combobox', { name: /Organization/ })
    await waitFor(() => expect(organization).toHaveValue('Halden Foods'))
    expect(screen.queryByText(WARNING)).not.toBeInTheDocument()

    await user.clear(organization)
    await user.type(organization, 'orrin')
    await user.click(await screen.findByRole('option', { name: 'Orrin Analytics' }))
    await waitFor(() => expect(organization).toHaveValue('Orrin Analytics'))

    expect(await screen.findByText(WARNING)).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'PATCH')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true))
    expect(calls.find((call) => call.method === 'PATCH')!.body).toEqual({ organization_id: 2 })
  })

  it('warns when the organization is removed', async () => {
    const user = userEvent.setup()
    setup()
    renderWithProviders(<ContactForm open onOpenChange={() => {}} contactId={7} />)
    const organization = await screen.findByRole('combobox', { name: /Organization/ })
    await waitFor(() => expect(organization).toHaveValue('Halden Foods'))
    await user.click(screen.getByRole('button', { name: 'Clear organization' }))
    expect(await screen.findByText(WARNING)).toBeInTheDocument()
  })

  it('says nothing for other changes', async () => {
    const user = userEvent.setup()
    setup()
    renderWithProviders(<ContactForm open onOpenChange={() => {}} contactId={7} />)
    const name = await screen.findByLabelText('Name')
    await waitFor(() => expect(name).toHaveValue('Maya Chen'))
    await user.type(screen.getByLabelText(/Job title/), ' and Finance')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
