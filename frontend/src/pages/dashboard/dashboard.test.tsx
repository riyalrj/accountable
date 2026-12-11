import { render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MonthTick, MonthTooltip } from '../../components/charts/chartParts'
import { Reply, fakeApi } from '../../test/fakeApi'
import { dashboard } from '../../test/data'
import { currentLocation, renderApp } from '../../test/render'

describe('the dashboard', () => {
  it('shows the headline figures and the alerts', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    const { user } = renderApp('/')

    expect(await screen.findByText('Tuesday, Dec 8, 2026')).toBeInTheDocument()
    expect(screen.getByTestId('figure-open-pipeline')).toHaveTextContent('$1,500,000')
    expect(screen.getByText('30 open deals')).toBeInTheDocument()
    expect(screen.getByTestId('figure-expected-revenue')).toHaveTextContent('$640,000')
    expect(screen.getByTestId('figure-won-this-month')).toHaveTextContent('$52,000')
    expect(screen.getByText('2 deals so far in December')).toBeInTheDocument()
    expect(screen.getByTestId('figure-win-rate')).toHaveTextContent('73%')
    expect(screen.getByText('24 won, 9 lost')).toBeInTheDocument()

    const late = screen.getByRole('link', { name: '3 deals are past their close date' })
    expect(late).toHaveAttribute('href', '/deals?late=true')
    await user.click(screen.getByRole('link', { name: '1 follow-up is overdue' }))
    expect(screen.getByRole('heading', { name: 'Follow-ups' })).toHaveFocus()
  })

  it('shows the stage table, the funnel and both charts', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    renderApp('/')

    const stages = await screen.findByTestId('stage-table')
    expect(within(stages).getByRole('rowheader', { name: 'Proposal' })).toBeInTheDocument()
    expect(within(stages).getAllByText('30%')).toHaveLength(1)
    expect(within(stages).getByText('$1,500,000')).toBeInTheDocument()

    const funnel = screen.getByRole('list', { name: 'Value that reached each stage' })
    expect(within(funnel).getByText('60% carried on')).toBeInTheDocument()
    expect(within(funnel).getByText('0% carried on')).toBeInTheDocument()

    expect(screen.getByTestId('year-revenue')).toHaveTextContent('$760,000')
    expect(screen.getByTestId('year-count')).toHaveTextContent('14 deals')
    expect(screen.getByRole('table', { name: 'Revenue won per month' })).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Deals won per month' })).toBeInTheDocument()
    expect(screen.getAllByRole('rowheader', { name: 'Dec 2026 (so far)' })).toHaveLength(2)
    expect(screen.getAllByRole('img')[0]).toHaveAccessibleName(/Revenue won/)
    // The best month's value is written over its point.
    await waitFor(() => expect(document.querySelectorAll('.recharts-wrapper text').length).toBeGreaterThan(0))
  })

  it('draws both charts in token colors, so they follow the mode (R-MODE-3)', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    renderApp('/')
    await waitFor(() => expect(document.querySelectorAll('.recharts-cartesian-grid line').length).toBeGreaterThan(0))
    await waitFor(() => expect(document.querySelectorAll('.recharts-wrapper text').length).toBeGreaterThan(0))

    const painted = [...document.querySelectorAll('.recharts-wrapper [fill], .recharts-wrapper [stroke]')]
    const colors = new Set(
      painted
        .flatMap((el) => [el.getAttribute('fill'), el.getAttribute('stroke')])
        .filter((value): value is string => value !== null && value !== 'none'),
    )
    expect([...colors].filter((value) => !/^var\(--color-[a-z-]+\)$/.test(value))).toEqual([])
    // Grid lines, axis labels, the best month's value, the line and columns,
    // and the hollow current month.
    for (const token of ['grid', 'ink-muted', 'ink', 'sea-green', 'panel']) {
      expect(colors, token).toContain(`var(--color-${token})`)
    }
  })

  it('lists follow-ups and recent activity, each linking to its record', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    renderApp('/')

    const overdue = await screen.findByTestId('follow-ups-overdue')
    expect(within(overdue).getByRole('heading', { name: 'Overdue (1)' })).toBeInTheDocument()
    expect(within(overdue).getByRole('link', { name: 'Acme line 3 retrofit' })).toHaveAttribute('href', '/deals/21')
    expect(within(screen.getByTestId('follow-ups-today')).getByText('Today')).toBeInTheDocument()
    const week = screen.getByTestId('follow-ups-week')
    expect(within(week).getByRole('link', { name: 'Lee Park' })).toHaveAttribute('href', '/contacts/12')
    expect(screen.getByText('5 more due after Dec 15')).toBeInTheDocument()

    const recent = screen.getByTestId('recent')
    expect(within(recent).getAllByRole('listitem')).toHaveLength(5)
    expect(within(recent).getByText(/Call on/)).toBeInTheDocument()
    expect(within(recent).getByText(/Email with/)).toBeInTheDocument()
    expect(within(recent).getByText(/moved from Qualified to/)).toBeInTheDocument()
    expect(within(recent).getAllByText(/became a customer when/)).toHaveLength(2)
    expect(within(recent).getByText('A deleted deal').tagName).toBe('STRONG')
  })

  it('marks a follow-up done and moves focus to the next one', async () => {
    let data = dashboard()
    const api = fakeApi({
      'GET /dashboard': () => data,
      'PATCH /activities/61': () => {
        data = { ...data, follow_ups: { ...data.follow_ups, overdue: [] } }
        return { id: 61 }
      },
    })
    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'Mark done: Chase the signed quote' }))
    expect(await screen.findByText('Follow-up marked done.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Mark done: Send the pricing sheet' })).toHaveFocus())
    expect(api.sent('PATCH', '/activities/61')).toHaveLength(1)
  })

  it('moves focus to the heading when the last follow-up is done', async () => {
    const one = dashboard()
    let data = { ...one, follow_ups: { overdue: [], today: one.follow_ups.today, week: [], later: 0 } }
    fakeApi({
      'GET /dashboard': () => data,
      'PATCH /activities/62': () => {
        data = { ...data, follow_ups: { ...data.follow_ups, today: [] } }
        return { id: 62 }
      },
    })
    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'Mark done: Send the pricing sheet' }))
    expect(await screen.findByText('Nothing is due in the next 7 days.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Follow-ups' })).toHaveFocus())
  })

  it('shows a quiet dashboard when there is nothing yet', async () => {
    const empty = dashboard()
    fakeApi({
      'GET /dashboard': {
        ...empty,
        months: empty.months.map((m) => ({ ...m, revenue: 0, count: 0 })),
        open: { count: 0, value: 0, expected: 0 },
        stages: empty.stages.map((s) => ({ ...s, count: 0, value: 0, expected: 0 })),
        win_rate: { won: 0, lost: 0, rate: null },
        funnel: empty.funnel.map((f) => ({ ...f, value: 0, carried_on: null })),
        follow_ups: { overdue: [], today: [], week: [], later: 0 },
        recent: [],
        alerts: { overdue: 0, late: 0 },
      },
    })
    renderApp('/')
    expect(await screen.findByText('No closed deals yet')).toBeInTheDocument()
    expect(screen.getByTestId('figure-win-rate')).toHaveTextContent('None')
    expect(screen.getByText('No deals were created in the last 12 months.')).toBeInTheDocument()
    expect(screen.getByText('Nothing is due in the next 7 days.')).toBeInTheDocument()
    expect(screen.getByText('Nothing has happened yet.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /close date/ })).not.toBeInTheDocument()
    expect(within(screen.getByTestId('stage-table')).getAllByText('0%')).toHaveLength(4)
  })

  it('says when it is loading and when it could not load', async () => {
    fakeApi({ 'GET /dashboard': new Reply(500) })
    renderApp('/')
    expect(screen.getByText('Loading the dashboard...')).toBeInTheDocument()
    expect(
      await screen.findByText("Couldn't load the dashboard. Check that the server is running."),
    ).toBeInTheDocument()
  })

  it('opens New deal from the band', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'New deal' }))
    expect(await screen.findByRole('dialog', { name: 'New deal' })).toBeInTheDocument()
    expect(currentLocation()).toBe('/')
  })
})

describe('the month charts’ parts', () => {
  const labels = new Map([
    ['2026-01', { month: '2026-01', label: 'Jan', year: '2026', show: true }],
    ['2026-02', { month: '2026-02', label: 'Feb', year: null, show: false }],
    ['2026-03', { month: '2026-03', label: 'Mar', year: null, show: true }],
  ])

  it('labels a month under the axis, with its year or "so far"', () => {
    const { container } = render(
      <svg>
        <MonthTick x={10} y={20} payload={{ value: '2026-01' }} labels={labels} current="2026-03" />
        <MonthTick x={30} y={20} payload={{ value: '2026-02' }} labels={labels} current="2026-03" />
        <MonthTick x={50} y={20} payload={{ value: '2026-03' }} labels={labels} current="2026-03" />
        <MonthTick x={70} y={20} labels={labels} current="2026-03" />
      </svg>,
    )
    expect([...container.querySelectorAll('text')].map((t) => t.textContent)).toEqual(['Jan', '2026', 'Mar', 'so far'])
  })

  it('says a month’s figures in the tooltip only while hovered', () => {
    const figure = { month: '2026-11', revenue: 245000, count: 4 }
    const { rerender } = render(<MonthTooltip active payload={[{ payload: figure }]} current="2026-12" />)
    expect(screen.getByText('Nov 2026: $245,000 from 4 deals')).toBeInTheDocument()
    rerender(<MonthTooltip active={false} payload={[{ payload: figure }]} current="2026-12" />)
    expect(screen.queryByText(/Nov 2026/)).not.toBeInTheDocument()
  })
})
