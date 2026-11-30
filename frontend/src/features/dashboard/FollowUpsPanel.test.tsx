import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FollowUp } from '../../lib/types'
import { mockApi, renderWithProviders } from '../../test/helpers'
import { FollowUpsPanel } from './FollowUpsPanel'

const followUp = (id: number, description: string, days: number, record: FollowUp['record']): FollowUp => ({
  activity_id: id,
  type: 'call',
  description,
  follow_up_date: '2026-11-29',
  due_in_days: days,
  record,
})

const overdue = [followUp(1, 'Chase the signed order form', -5, { kind: 'deal', id: 3, name: 'Line upgrade' })]
const comingUp = [
  followUp(2, 'Walk through the contract changes', 0, { kind: 'deal', id: 4, name: 'Fleet tracking' }),
  followUp(3, 'Share the case study', 1, { kind: 'contact', id: 9, name: 'Priya Natarajan' }),
  followUp(4, 'Send the onboarding pack', 3, { kind: 'contact', id: 10, name: 'Ravi Menon' }),
]

describe('FollowUpsPanel', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps Overdue and Coming up as separate groups', () => {
    mockApi({})
    renderWithProviders(<FollowUpsPanel overdue={overdue} comingUp={comingUp} />)
    const overdueGroup = screen.getByRole('region', { name: 'Overdue' })
    const comingGroup = screen.getByRole('region', { name: 'Coming up' })
    expect(within(overdueGroup).getAllByRole('listitem')).toHaveLength(1)
    expect(within(comingGroup).getAllByRole('listitem')).toHaveLength(3)
    expect(within(overdueGroup).getByText('Chase the signed order form')).toBeInTheDocument()
  })

  it('says how far off each one is in words, and links to its record', () => {
    mockApi({})
    renderWithProviders(<FollowUpsPanel overdue={overdue} comingUp={comingUp} />)
    expect(screen.getByText('5 days overdue')).toBeInTheDocument()
    expect(screen.getByText('Due today')).toBeInTheDocument()
    expect(screen.getByText('Due tomorrow')).toBeInTheDocument()
    expect(screen.getByText('Due in 3 days')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Line upgrade' })).toHaveAttribute('href', '/deals/3')
    expect(screen.getByRole('link', { name: 'Priya Natarajan' })).toHaveAttribute('href', '/contacts/9')
  })

  it('ticking Done calls the API and takes the item off the list', async () => {
    const user = userEvent.setup()
    const calls = mockApi({ 'PATCH /api/activities/2': {} })
    renderWithProviders(<FollowUpsPanel overdue={overdue} comingUp={comingUp} />)
    await user.click(screen.getByRole('checkbox', { name: 'Mark done: Walk through the contract changes' }))
    expect(screen.queryByText('Walk through the contract changes')).not.toBeInTheDocument()
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'PATCH')).toMatchObject({
        path: '/api/activities/2',
        body: { done: true },
      }),
    )
    expect(within(screen.getByRole('region', { name: 'Coming up' })).getAllByRole('listitem')).toHaveLength(2)
  })

  it('puts the item back if the save fails', async () => {
    const user = userEvent.setup()
    mockApi({ 'PATCH /api/activities/2': () => new Response('{}', { status: 500 }) })
    renderWithProviders(<FollowUpsPanel overdue={overdue} comingUp={comingUp} />)
    await user.click(screen.getByRole('checkbox', { name: 'Mark done: Walk through the contract changes' }))
    expect(await screen.findByText('Walk through the contract changes')).toBeInTheDocument()
  })
})
