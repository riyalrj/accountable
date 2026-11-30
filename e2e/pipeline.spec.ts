import { expect, reseed, test } from './fixtures'
import { allDeals, getJson, pick, today } from './helpers'
import type { APIRequestContext, Locator, Page } from '@playwright/test'

test.describe.configure({ mode: 'serial' })
test.beforeAll(() => reseed())

type Card = { id: number; name: string; value: number; probability: number }
type Board = {
  open_value: number
  open_expected: number
  columns: { stage: string; count: number; value: number; expected: number; deals: Card[] }[]
}

const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`
const column = (page: Page, name: string) => page.getByRole('list', { name: `${name} deals` })
const header = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const summary = (page: Page) => page.getByRole('region', { name: 'Open pipeline' })
const cardOf = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}\\s`) })

async function boardOf(api: APIRequestContext): Promise<Board> {
  return getJson<Board>(api, '/api/pipeline')
}

async function namesIn(page: Page, name: string): Promise<string[]> {
  return column(page, name)
    .getByRole('button')
    .evaluateAll((cards) => cards.map((c) => c.firstElementChild!.textContent!))
}

/** Drags with the mouse: picks up past dnd-kit's 5 px threshold, then moves in small steps. */
async function drag(page: Page, source: Locator, to: { x: number; y: number }) {
  const box = (await source.boundingBox())!
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 12, start.y + 4, { steps: 4 })
  await page.mouse.move(to.x, to.y, { steps: 25 })
  await page.waitForTimeout(150)
  await page.mouse.up()
}

/** A point in the upper part of a card, so the dragged card lands just above it. */
async function aboveCard(target: Locator) {
  const box = (await target.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height * 0.2 }
}

/** A point in the lower part of a card, so the dragged card lands just below it. */
async function belowCard(target: Locator) {
  const box = (await target.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height * 0.85 }
}

test('dragging between columns changes the totals before the server answers', async ({ page, api }) => {
  const before = await boardOf(api)
  const qualified = before.columns.find((c) => c.stage === 'qualified')!
  const proposal = before.columns.find((c) => c.stage === 'proposal')!
  const deal = qualified.deals[0]
  const expectedAfter = Math.floor(
    (before.columns
      .slice(0, 4)
      .flatMap((c) => c.deals)
      .reduce((sum, d) => sum + d.value * (d.id === deal.id ? 50 : d.probability), 0) +
      50) /
      100,
  )

  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/deals/*/move', async (route) => {
    await held
    await route.continue()
  })

  await page.goto('/pipeline')
  await expect(summary(page)).toContainText(money(before.open_expected))
  await drag(page, cardOf(page, deal.name), await aboveCard(column(page, 'Proposal').getByRole('button').first()))

  // The call is still held back, and everything has moved.
  await expect(header(page, 'Proposal')).toContainText(`${proposal.count + 1} deals`)
  await expect(header(page, 'Proposal')).toContainText(money(proposal.value + deal.value))
  await expect(header(page, 'Qualified')).toContainText(`${qualified.count - 1} deals`)
  await expect(header(page, 'Qualified')).toContainText(money(qualified.value - deal.value))
  await expect(summary(page)).toContainText(money(expectedAfter))
  await expect(summary(page)).toContainText(money(before.open_value))
  await expect.poll(() => namesIn(page, 'Proposal')).toEqual([deal.name, ...proposal.deals.map((d) => d.name)])

  const saved = page.waitForResponse((r) => r.url().includes(`/api/deals/${deal.id}/move`))
  release()
  expect((await saved).status()).toBe(200)
  await page.unroute('**/api/deals/*/move')
  expect((await boardOf(api)).open_expected).toBe(expectedAfter)

  await page.goto('/deals')
  await page.getByRole('searchbox', { name: 'Search deals' }).fill(deal.name)
  const row = page.getByRole('table', { name: 'Deals' }).getByRole('row').filter({ hasText: deal.name })
  await expect(row).toContainText('Proposal')
  await expect(row).toContainText('50%')
})

test('a card dropped between two cards, then higher and lower in its own column, stays exactly there', async ({
  page,
  api,
}) => {
  const before = await boardOf(api)
  const deal = before.columns.find((c) => c.stage === 'new')!.deals[0]
  await page.goto('/pipeline')

  // Between the first and second Negotiation cards. namesIn reads the page as it is, so wait for the cards.
  const negotiation = column(page, 'Negotiation').getByRole('button')
  await expect(negotiation).toHaveCount(before.columns.find((c) => c.stage === 'negotiation')!.deals.length)
  const [first, second] = await namesIn(page, 'Negotiation')
  await drag(page, cardOf(page, deal.name), await aboveCard(negotiation.nth(1)))
  await expect.poll(async () => (await namesIn(page, 'Negotiation')).slice(0, 3)).toEqual([first, deal.name, second])
  await page.waitForLoadState('networkidle')

  // Higher in its own column: to the top.
  await drag(page, cardOf(page, deal.name), await aboveCard(negotiation.first()))
  await expect.poll(async () => (await namesIn(page, 'Negotiation'))[0]).toBe(deal.name)
  await page.waitForLoadState('networkidle')

  // Lower in its own column: below the third card.
  const third = (await namesIn(page, 'Negotiation'))[2]
  await drag(page, cardOf(page, deal.name), await belowCard(cardOf(page, third)))
  await expect.poll(async () => (await namesIn(page, 'Negotiation')).indexOf(deal.name)).toBe(2)
  await page.waitForLoadState('networkidle')

  const shown = await namesIn(page, 'Negotiation')
  await page.reload()
  await expect.poll(() => namesIn(page, 'Negotiation')).toEqual(shown)
})

test('Add deal in a column adds a deal at the top of that column, at that stage', async ({ page, api }) => {
  await page.goto('/pipeline')
  await page.getByRole('button', { name: 'Add deal in Negotiation' }).click()
  const dialog = page.getByRole('dialog', { name: 'New deal' })
  await expect(dialog.getByRole('combobox', { name: 'Stage' })).toHaveText('Negotiation')
  await expect(dialog.getByLabel('Probability (%)')).toHaveValue('75')
  await dialog.getByLabel('Name').fill('Board added deal')
  await pick(dialog, 'Organization', 'orrin', 'Orrin Analytics')
  await dialog.getByLabel('Value in US dollars').fill('15000')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect.poll(async () => (await namesIn(page, 'Negotiation'))[0]).toBe('Board added deal')

  const [created] = await allDeals(api, { q: 'Board added deal' })
  expect(created.stage).toBe('negotiation')
  expect(created.probability).toBe(75)
})

test('late cards say so, Won and Lost show the last 90 days, and older wins stay in the Deals table', async ({
  page,
  api,
}) => {
  const late = await allDeals(api, { late: true })
  const day = await today(api)
  const cutoff = new Date(`${day}T00:00:00Z`)
  cutoff.setUTCDate(cutoff.getUTCDate() - 90)
  const oldWin = (await allDeals(api, { stage: 'won' })).find((d) => d.close_date < cutoff.toISOString().slice(0, 10))!
  expect(oldWin).toBeTruthy()

  await page.goto('/pipeline')
  for (const deal of late) {
    const card = cardOf(page, deal.name)
    await expect(card).toContainText('Late')
  }
  await expect(header(page, 'Won')).toContainText('Closed in the last 90 days')
  await expect(header(page, 'Lost')).toContainText('Closed in the last 90 days')
  await expect(cardOf(page, oldWin.name)).toHaveCount(0)

  await page.goto('/deals')
  await page.getByRole('searchbox', { name: 'Search deals' }).fill(oldWin.name)
  await expect(
    page.getByRole('table', { name: 'Deals' }).getByRole('link', { name: oldWin.name, exact: true }),
  ).toBeVisible()
})

test('when the move fails, the card and totals go back and a message says so', async ({ page, api, consoleWatch }) => {
  consoleWatch.allowHttpStatus(500)
  const before = await boardOf(api)
  const qualified = before.columns.find((c) => c.stage === 'qualified')!
  const deal = qualified.deals[0]
  const names = qualified.deals.map((d) => d.name)
  await page.route('**/api/deals/*/move', (route) => route.fulfill({ status: 500, body: '{"detail":"Server error"}' }))

  await page.goto('/pipeline')
  await drag(page, cardOf(page, deal.name), await aboveCard(column(page, 'Proposal').getByRole('button').first()))
  await expect(page.getByText("The move wasn't saved. Try again.").first()).toBeVisible()
  await expect.poll(() => namesIn(page, 'Qualified')).toEqual(names)
  await expect(header(page, 'Qualified')).toContainText(`${qualified.count} deals`)
  await expect(summary(page)).toContainText(money(before.open_expected))
  await page.unroute('**/api/deals/*/move')
})

test('clicking a card opens the deal', async ({ page, api }) => {
  const deal = (await boardOf(api)).columns.find((c) => c.stage === 'proposal')!.deals[0]
  await page.goto('/pipeline')
  await cardOf(page, deal.name).click()
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`))
  await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible()
})
