import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '../../test/helpers'
import { dashboard, sampleApi } from '../../test/sampleData'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the dashboard', () => {
  it("shows this month's revenue, how it compares with last month, and the other figures", async () => {
    sampleApi()
    renderApp('/')
    const hero = await screen.findByRole('region', { name: 'Sales this month' })
    expect(within(hero).getByRole('heading', { name: 'Revenue won in November' })).toBeInTheDocument()
    expect(hero).toHaveTextContent('$30,000')
    expect(hero).toHaveTextContent('+25% on October, from 1 deal won')
    expect(hero).toHaveTextContent('$60,000')
    expect(hero).toHaveTextContent('2 open deals')
    expect(hero).toHaveTextContent('67%')
    expect(hero).toHaveTextContent('2 of 3 closed')
    expect(screen.getByText('Sunday, Nov 29, 2026')).toBeInTheDocument()
  })

  it('says when there was no revenue last month and no deal has closed', async () => {
    sampleApi({ 'GET /api/dashboard': { ...dashboard, change_pct: null, win_rate: null, won_12m: 0, lost_12m: 0 } })
    renderApp('/')
    const hero = await screen.findByRole('region', { name: 'Sales this month' })
    expect(hero).toHaveTextContent('No revenue last month, from 1 deal won')
    expect(hero).toHaveTextContent('None yet')
    expect(hero).toHaveTextContent('No closed deals yet')
  })

  it('shows a fall in revenue without a plus sign', async () => {
    sampleApi({ 'GET /api/dashboard': { ...dashboard, change_pct: -40 } })
    renderApp('/')
    expect(await screen.findByRole('region', { name: 'Sales this month' })).toHaveTextContent('-40% on October')
  })

  it('draws each chart, and describes it for screen readers', async () => {
    sampleApi()
    const { container } = renderApp('/')
    await screen.findByRole('region', { name: 'Sales this month' })
    expect(screen.getByText(/^Revenue won by month, from/)).toBeInTheDocument()
    expect(screen.getByText(/^Open pipeline by stage: /)).toBeInTheDocument()
    expect(screen.getByText(/^Sales funnel for deals created in the last 12 months: /)).toBeInTheDocument()
    expect(screen.getByText(/^Deals won and lost each month: 2 won and 1 lost/)).toBeInTheDocument()
    // The funnel's labels under each bar: the first stage starts it, the rest show their share.
    const svgText = Array.from(container.querySelectorAll('svg text')).map((node) => node.textContent)
    expect(svgText).toContain('Start')
    expect(svgText).toContain('78%')
    // This month's point on the revenue line carries its value.
    expect(svgText).toContain('$30K')
  })

  it('lists the follow-ups and the recent activity', async () => {
    sampleApi()
    renderApp('/')
    const overdue = await screen.findByRole('region', { name: 'Overdue' })
    expect(overdue).toHaveTextContent('Chase the signed order form')
    const recent = screen.getByRole('list', { name: 'Recent activity entries' })
    expect(within(recent).getByRole('link', { name: 'Maya Chen' })).toHaveAttribute('href', '/contacts/7')
    expect(recent).toHaveTextContent('Moved from Qualified to Proposal')
  })

  it('opens the new deal form', async () => {
    const user = userEvent.setup()
    sampleApi()
    renderApp('/')
    await screen.findByRole('region', { name: 'Sales this month' })
    await user.click(screen.getByRole('button', { name: 'New deal' }))
    expect(await screen.findByRole('dialog', { name: 'New deal' })).toBeInTheDocument()
  })

  it('offers to try again when it fails to load', async () => {
    sampleApi({ 'GET /api/dashboard': () => new Response('{}', { status: 500 }) })
    renderApp('/')
    expect(await screen.findByRole('button', { name: 'try again' })).toBeInTheDocument()
  })
})
