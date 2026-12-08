import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { getJson, makeDeal, unique } from './helpers'

// SC6, R-DASH-1 to R-DASH-7, R-TAB-7: the dashboard matches /api/dashboard.

interface MonthFigure {
  month: string
  revenue: number
  count: number
}

interface DashboardData {
  months: MonthFigure[]
  year: { revenue: number; count: number }
  open: { count: number; value: number; expected: number }
  stages: Array<{ stage: string; count: number; value: number; expected: number }>
  won_this_month: { value: number; count: number }
  win_rate: { won: number; lost: number; rate: number | null }
  alerts: { overdue: number; late: number }
}

const NAMES: Record<string, string> = {
  new: 'New',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
}

function money(n: number) {
  return `$${n.toLocaleString('en-US')}`
}

function monthName(month: string) {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
}

function dashboard(page: Page) {
  return getJson<DashboardData>(page.request, '/dashboard')
}

test('the figures, the stage table and the charts match the API', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('recent')).toBeVisible()
  const data = await dashboard(page)

  await expect(page.getByTestId('figure-open-pipeline')).toHaveText(money(data.open.value))
  await expect(page.getByText(`${data.open.count} open deals`)).toBeVisible()
  await expect(page.getByTestId('figure-expected-revenue')).toHaveText(money(data.open.expected))
  await expect(page.getByTestId('figure-won-this-month')).toHaveText(money(data.won_this_month.value))
  const rate = data.win_rate.rate === null ? 'None' : `${Math.round(data.win_rate.rate * 100)}%`
  await expect(page.getByTestId('figure-win-rate')).toHaveText(rate)
  await expect(page.getByText(`${data.win_rate.won} won, ${data.win_rate.lost} lost`)).toBeVisible()

  const table = page.getByTestId('stage-table')
  for (const s of data.stages) {
    const row = table.getByRole('row', { name: new RegExp(`^${NAMES[s.stage]}\\b`) })
    await expect(row).toContainText(String(s.count))
    await expect(row).toContainText(money(s.value))
    await expect(row).toContainText(money(s.expected))
  }
  await expect(table.getByRole('row', { name: /^Total/ })).toContainText(money(data.open.value))

  // Twelve months, ending with this month, in each chart's table.
  await expect(page.getByTestId('year-revenue')).toHaveText(money(data.year.revenue))
  await expect(page.getByTestId('year-count')).toHaveText(
    `${data.year.count} ${data.year.count === 1 ? 'deal' : 'deals'}`,
  )
  expect(data.months).toHaveLength(12)
  const now = new Date()
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  expect(data.months[11].month).toBe(thisMonth)
  const revenue = page.getByRole('table', { name: 'Revenue won per month' })
  const deals = page.getByRole('table', { name: 'Deals won per month' })
  await expect(revenue.locator('tbody tr')).toHaveCount(12)
  for (const [i, m] of data.months.entries()) {
    const label = `${monthName(m.month)}${i === 11 ? ' (so far)' : ''}`
    await expect(revenue.locator('tbody tr').nth(i)).toHaveText(`${label}${money(m.revenue)}`)
    await expect(deals.locator('tbody tr').nth(i)).toHaveText(`${label}${m.count}`)
  }
  await expect(page.getByRole('img', { name: /^Revenue won per month, / })).toBeAttached()
  await expect(page.getByRole('img', { name: /^Deals won per month, / })).toBeAttached()
})

test('the chart tooltips give the full figures', async ({ page }) => {
  await page.goto('/')
  const data = await dashboard(page)
  const last = data.months[11]
  const deals = last.count === 1 ? '1 deal' : `${last.count} deals`
  const expected = `${monthName(last.month)} so far: ${money(last.revenue)} from ${deals}`

  const wonChart = page.getByRole('img', { name: /^Deals won per month/ })
  // The charts sit below the fold; the mouse only reaches what is on screen.
  await wonChart.scrollIntoViewIfNeeded()
  const box = (await wonChart.boundingBox())!
  // The last column sits at the right end of the plot.
  await page.mouse.move(box.x + box.width - 40, box.y + box.height / 2)
  await expect(wonChart.locator('.recharts-tooltip-wrapper')).toHaveText(expected)

  const revenueChart = page.getByRole('img', { name: /^Revenue won per month/ })
  await revenueChart.scrollIntoViewIfNeeded()
  const rbox = (await revenueChart.boundingBox())!
  await page.mouse.move(rbox.x + rbox.width - 22, rbox.y + rbox.height / 2)
  await expect(revenueChart.locator('.recharts-tooltip-wrapper')).toHaveText(expected)
})

test('marking a deal won raises Won this month by its value', async ({ page }) => {
  const deal = await makeDeal(page.request, { name: unique('Big win'), value: 33_000, stage: 'negotiation' })
  await page.goto('/')
  const before = (await dashboard(page)).won_this_month.value
  await expect(page.getByTestId('figure-won-this-month')).toHaveText(money(before))

  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit deal' })
  await expect(dialog.getByLabel('Name')).toHaveValue(deal.name)
  await dialog.getByLabel('Stage').selectOption('won')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByTestId('figure-won-this-month')).toHaveText(money(before + 33_000))
  await expect(page.getByTestId('recent')).toContainText(`${deal.name} moved from Negotiation to Won`)
})

test('the alert links go to the follow-ups and the late deals', async ({ page }) => {
  await page.goto('/')
  const data = await dashboard(page)
  expect(data.alerts.overdue).toBeGreaterThan(0)
  expect(data.alerts.late).toBeGreaterThan(0)

  const overdue = data.alerts.overdue === 1 ? '1 follow-up is overdue' : `${data.alerts.overdue} follow-ups are overdue`
  await page.getByRole('link', { name: overdue }).click()
  await expect(page.getByRole('heading', { name: 'Follow-ups' })).toBeFocused()
  await expect(page.getByTestId('follow-ups-overdue')).toContainText(`Overdue (${data.alerts.overdue})`)

  const late =
    data.alerts.late === 1 ? '1 deal is past its close date' : `${data.alerts.late} deals are past their close date`
  await page.getByRole('link', { name: late }).click()
  await expect(page).toHaveURL(/\/deals\?late=true$/)
  await expect(page.getByRole('button', { name: 'Late only' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('range')).toHaveText(new RegExp(`of ${data.alerts.late}$`))
  const rows = page.locator('tbody tr')
  await expect(rows.first()).toContainText('Late')
})
