import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi, renderWithProviders } from '../../test/helpers'
import type { TimelineItem } from '../../lib/types'
import { Timeline } from './Timeline'

const activity = (
  id: number,
  type: 'note' | 'call' | 'email',
  description: string,
  extra: Partial<TimelineItem> = {},
) => ({
  kind: 'activity' as const,
  id,
  at: '2026-11-20T14:30:00',
  type,
  description,
  follow_up_date: null,
  done: false,
  overdue: false,
  due_in_days: null,
  contact_id: 5,
  deal_id: null,
  ...extra,
})

const stageChange = {
  kind: 'stage_change' as const,
  id: 9,
  at: '2026-11-21T09:00:00',
  deal_id: 3,
  from_stage: 'proposal' as const,
  to_stage: 'negotiation' as const,
  deal: { id: 3, name: 'Renewal 2027' },
}

describe('Timeline', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows each type with its icon and label, and stage changes in words', async () => {
    mockApi({
      'GET /api/contacts/5/timeline': {
        items: [
          stageChange,
          activity(1, 'note', 'Budget confirmed'),
          activity(2, 'call', 'Walked through pricing'),
          activity(3, 'email', 'Sent the proposal', { follow_up_date: '2026-11-27', overdue: true, due_in_days: -2 }),
        ],
        has_more: false,
      },
    })
    renderWithProviders(<Timeline kind="contacts" id={5} />)
    const list = await screen.findByRole('list', { name: 'Timeline entries' })
    const entries = within(list).getAllByRole('listitem')
    expect(entries).toHaveLength(4)

    expect(entries[0]).toHaveTextContent('Moved from Proposal to Negotiation')
    expect(entries[0].querySelector('.lucide-arrow-right-left')).not.toBeNull()
    expect(entries[1]).toHaveTextContent('Note')
    expect(entries[1].querySelector('.lucide-file-text')).not.toBeNull()
    expect(entries[2]).toHaveTextContent('Call')
    expect(entries[2].querySelector('.lucide-phone')).not.toBeNull()
    expect(entries[3]).toHaveTextContent('Email')
    expect(entries[3].querySelector('.lucide-mail')).not.toBeNull()

    // A follow-up has its Done checkbox, and overdue says so in words.
    expect(within(entries[3]).getByRole('checkbox', { name: 'Mark done: Sent the proposal' })).not.toBeChecked()
    expect(entries[3]).toHaveTextContent('Overdue')
    expect(entries[3]).toHaveTextContent('2 days overdue')
    expect(entries[3]).toHaveTextContent('Follow-up Nov 27, 2026')
  })

  it('labels deal entries on a contact timeline with the deal name as a link', async () => {
    mockApi({
      'GET /api/contacts/5/timeline': {
        items: [
          stageChange,
          activity(4, 'call', 'Agreed the term', { deal: { id: 3, name: 'Renewal 2027' }, deal_id: 3 }),
        ],
        has_more: false,
      },
    })
    renderWithProviders(<Timeline kind="contacts" id={5} />)
    const links = await screen.findAllByRole('link', { name: 'Renewal 2027' })
    expect(links).toHaveLength(2)
    expect(links[0]).toHaveAttribute('href', '/deals/3')
  })

  it('Show more asks for the next 50', async () => {
    const user = userEvent.setup()
    const first = Array.from({ length: 50 }, (_, i) => activity(100 - i, 'note', `Entry ${i}`))
    const calls = mockApi({
      'GET /api/deals/3/timeline': (url: URL) =>
        url.searchParams.get('offset') === '50'
          ? { items: [activity(1, 'call', 'The last one')], has_more: false }
          : { items: first, has_more: true },
    })
    renderWithProviders(<Timeline kind="deals" id={3} />)
    await user.click(await screen.findByRole('button', { name: 'Show more' }))
    expect(await screen.findByText('The last one')).toBeInTheDocument()
    const offsets = calls.filter((c) => c.path === '/api/deals/3/timeline').map((c) => c.params.get('offset'))
    expect(offsets).toEqual(['0', '50'])
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument())
  })

  it('ticking Done saves it', async () => {
    const user = userEvent.setup()
    const calls = mockApi({
      'GET /api/deals/3/timeline': {
        items: [activity(1, 'call', 'Chase the order form', { follow_up_date: '2026-12-01', due_in_days: 2 })],
        has_more: false,
      },
      'PATCH /api/activities/1': {},
    })
    renderWithProviders(<Timeline kind="deals" id={3} />)
    await user.click(await screen.findByRole('checkbox', { name: 'Mark done: Chase the order form' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ done: true }))
  })
})
