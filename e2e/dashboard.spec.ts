import { expect, reseed, test } from './fixtures'
import { addDays, allDeals, choose, drag, getJson, money, today, upperPart } from './helpers'
import type { APIRequestContext, Page } from '@playwright/test'

test.describe.configure({ mode: 'serial' })
test.beforeAll(() => reseed())

type Dashboard = {
  revenue_this_month: number
  open_value: number
  open_count: number
  expected: number
  win_rate: number | null
  won_12m: number
  lost_12m: number
  months: { month: string; revenue: number; won: number; lost: number }[]
}

const dashboard = (api: APIRequestContext) => getJson<Dashboard>(api, '/api/dashboard')
const hero = (page: Page) => page.getByRole('region', { name: 'Sales this month' })

test('the figures shown match the API, and the open pipeline matches the open deals', async ({ page, api }) => {
  const data = await dashboard(api)
  await page.goto('/')
  await expect(hero(page)).toContainText(money(data.revenue_this_month))
  await expect(hero(page)).toContainText(money(data.open_value))
  await expect(hero(page)).toContainText(`${data.open_count} open deals`)
  await expect(hero(page)).toContainText(money(data.expected))
  await expect(hero(page)).toContainText(`${data.win_rate}%`)
  await expect(hero(page)).toContainText(`${data.won_12m} of ${data.won_12m + data.lost_12m} closed`)

  let openTotal = 0
  for (const stage of ['new', 'qualified', 'proposal', 'negotiation']) {
    openTotal += (await allDeals(api, { stage })).reduce((sum, d) => sum + d.value, 0)
  }
  expect(openTotal).toBe(data.open_value)
  await expect(page.getByRole('region', { name: 'Open pipeline' })).toContainText(money(openTotal))
})

test('dragging a deal to Won raises revenue this month, adds to the won bar and makes its contact a customer', async ({
  page,
  api,
}) => {
  const negotiation = await allDeals(api, { stage: 'negotiation' })
  const deal = negotiation.find((d) => d.contact)!
  await api.patch(`/api/contacts/${deal.contact!.id}`, { data: { status: 'qualified' } })
  const value = deal.value
  const before = await dashboard(api)
  const thisMonthWon = before.months[before.months.length - 1].won

  await page.goto('/pipeline')
  const card = page.getByRole('button', { name: new RegExp(`^${deal.name}\\s`) })
  const won = page.getByRole('list', { name: 'Won deals' })
  const target = (await won.getByRole('button').count())
    ? await upperPart(won.getByRole('button').first())
    : await upperPart(won)
  const saved = page.waitForResponse((r) => r.url().includes(`/api/deals/${deal.id}/move`))
  await drag(page, card, target)
  expect((await saved).status()).toBe(200)

  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(hero(page)).toContainText(money(before.revenue_this_month + value))
  const after = await dashboard(api)
  expect(after.revenue_this_month).toBe(before.revenue_this_month + value)
  expect(after.months[after.months.length - 1].won).toBe(thisMonthWon + 1)
  await expect(page.getByText(`This month, ${thisMonthWon + 1} won`)).toBeAttached()

  // The newest stage change is at the top of Recent activity.
  const recent = page.getByRole('list', { name: 'Recent activity entries' }).getByRole('listitem')
  await expect(recent.first()).toContainText('Moved from Negotiation to Won')
  await expect(recent.first()).toContainText(deal.name)

  const contact = await getJson<{ status: string }>(api, `/api/contacts/${deal.contact!.id}`)
  expect(contact.status).toBe('customer')
})

test('a new follow-up appears without a restart', async ({ page, api }) => {
  const [deal] = await allDeals(api, { stage: 'proposal' })
  const day = await today(api)
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Log activity' }).click()
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  await choose(dialog, page, 'Type', 'Email')
  await dialog.getByLabel('Description').fill('Send the signed contract back')
  await dialog.getByLabel(/Follow-up date/).fill(addDays(day, 2))
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  await page.getByRole('link', { name: 'Dashboard' }).click()
  const comingUp = page.getByRole('region', { name: 'Coming up' })
  const item = comingUp.getByRole('listitem').filter({ hasText: 'Send the signed contract back' })
  await expect(item).toContainText('Due in 2 days')
  await expect(item.getByRole('link', { name: deal.name })).toBeVisible()
})

test('the line chart, bar chart, stage bar and funnel are there, each with its heading and summary', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Revenue won by month' })).toBeVisible()
  await expect(page.getByText(/^Revenue won by month, from /)).toBeAttached()
  await expect(page.getByRole('heading', { name: 'Deals won and lost' })).toBeVisible()
  await expect(page.getByText(/^Deals won and lost each month: /)).toBeAttached()
  await expect(page.getByRole('heading', { name: 'Open pipeline', exact: true })).toBeVisible()
  await expect(page.getByText(/^Open pipeline by stage: /)).toBeAttached()
  await expect(page.getByRole('heading', { name: 'Sales funnel' })).toBeVisible()
  await expect(page.getByText(/^Sales funnel for deals created in the last 12 months: /)).toBeAttached()

  // The charts themselves: a line, bars and the stepped funnel.
  await expect(hero(page).locator('.recharts-line-curve')).toHaveCount(1)
  await expect(
    page.getByRole('region', { name: 'Deals won and lost' }).locator('.recharts-bar-rectangle').first(),
  ).toBeVisible()
  await expect(page.getByRole('region', { name: 'Sales funnel' }).locator('.recharts-bar-rectangle')).toHaveCount(5)
})
