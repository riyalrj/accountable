import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { getJson, makeContact, makeDeal, makeOrganization, todayIso, unique } from './helpers'

// SC4, R-PIPE-1 to R-PIPE-7.

function column(page: Page, stage: string) {
  return page.locator(`section[data-stage="${stage}"]`)
}

function card(page: Page, id: number) {
  return page.locator(`li[data-deal-id="${id}"]`)
}

function money(n: number) {
  return `$${n.toLocaleString('en-US')}`
}

function parseMoney(text: string | null): number {
  return Number((text ?? '').replace(/[$,]/g, ''))
}

function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

/** Drags with the mouse in small steps, as a person would. */
async function drag(page: Page, from: Locator, to: Locator) {
  const a = await from.boundingBox()
  const b = await to.boundingBox()
  if (!a || !b) throw new Error('drag: an element is not on screen')
  await page.mouse.move(a.x + a.width / 2, a.y + 16)
  await page.mouse.down()
  await page.mouse.move(a.x + a.width / 2, a.y + 30, { steps: 4 })
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 20 })
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 2, { steps: 2 })
  await page.mouse.up()
}

async function cardIds(page: Page, stage: string): Promise<number[]> {
  const ids = await column(page, stage)
    .locator('li[data-deal-id]')
    .evaluateAll((els) => els.map((el) => Number(el.getAttribute('data-deal-id'))))
  return ids
}

test('dragging a card to another column moves it before the server replies', async ({ page }) => {
  const deal = await makeDeal(page.request, { name: unique('Drag'), value: 10_000 })
  await page.goto('/pipeline')
  await expect(card(page, deal.id)).toBeVisible()
  const expectedBefore = parseMoney(await page.getByTestId('total-expected').textContent())

  // Hold the server's reply until the board has been checked.
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/deals/*/move', async (route) => {
    await held
    await route.continue()
  })

  const target = column(page, 'qualified').locator('li[data-deal-id]').first()
  await drag(page, card(page, deal.id), target)

  await expect(column(page, 'qualified').locator(`li[data-deal-id="${deal.id}"]`)).toBeVisible()
  await expect(card(page, deal.id)).toContainText('25%')
  // 10% to 25% of $10,000 adds $1,500 of expected revenue.
  await expect(page.getByTestId('total-expected')).toHaveText(money(expectedBefore + 1_500))

  const reply = page.waitForResponse('**/api/deals/*/move')
  release()
  expect((await reply).ok()).toBe(true)
  await page.unroute('**/api/deals/*/move')

  await page.goto(`/deals?q=${encodeURIComponent(deal.name)}`)
  const row = page.locator('tbody tr').first()
  await expect(row).toContainText('Qualified')
  await expect(row).toContainText('25%')
})

test('a card dropped in the middle of its column stays there after a refresh', async ({ page }) => {
  const org = await makeOrganization(page.request)
  const a = await makeDeal(page.request, { organization_id: org.id, stage: 'negotiation', name: unique('A') })
  const b = await makeDeal(page.request, { organization_id: org.id, stage: 'negotiation', name: unique('B') })
  const c = await makeDeal(page.request, { organization_id: org.id, stage: 'negotiation', name: unique('C') })
  await page.goto('/pipeline')
  await expect(card(page, a.id)).toBeVisible()
  // Newest first: C, B, A at the top of the column.
  expect((await cardIds(page, 'negotiation')).slice(0, 3)).toEqual([c.id, b.id, a.id])

  const saved = page.waitForResponse('**/api/deals/*/move')
  await drag(page, card(page, c.id), card(page, b.id))
  expect((await saved).ok()).toBe(true)
  await expect.poll(async () => (await cardIds(page, 'negotiation')).slice(0, 3)).toEqual([b.id, c.id, a.id])

  await page.reload()
  await expect.poll(async () => (await cardIds(page, 'negotiation')).slice(0, 3)).toEqual([b.id, c.id, a.id])
})

test('Add deal in Proposal puts the new deal at the top at 50%', async ({ page }) => {
  const org = await makeOrganization(page.request)
  const name = unique('Added')
  await page.goto('/pipeline')
  await page.getByRole('button', { name: 'Add deal in Proposal' }).click()
  const dialog = page.getByRole('dialog', { name: 'New deal' })
  await expect(dialog.getByLabel('Stage')).toHaveValue('proposal')
  await expect(dialog.getByLabel('Probability of close (%)')).toHaveValue('50')
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByLabel('Organization').click()
  await page.getByPlaceholder('Search organizations').fill(org.name)
  await page.getByRole('option', { name: org.name }).click()
  await dialog.getByLabel('Value (USD)').fill('12000')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  const first = column(page, 'proposal').locator('li[data-deal-id]').first()
  await expect(first).toContainText(name)
  await expect(first).toContainText('50%')
  await expect(first).toContainText('$12,000')
})

test('a late card shows the Late tag', async ({ page }) => {
  const deal = await makeDeal(page.request, { name: unique('Overdue'), close_date: '2020-01-15' })
  await page.goto('/pipeline')
  await expect(card(page, deal.id)).toContainText('Late')
  await expect(card(page, deal.id)).toContainText('Jan 15, 2020')
})

test("moving a deal to Won sets today's date and makes the contact a customer", async ({ page }) => {
  const org = await makeOrganization(page.request)
  const contact = await makeContact(page.request, { organization_id: org.id })
  const deal = await makeDeal(page.request, {
    organization_id: org.id,
    contact_id: contact.id,
    name: unique('Winning'),
  })
  await page.goto('/pipeline')
  await page.getByRole('button', { name: `Actions for ${deal.name}` }).click()
  const saved = page.waitForResponse('**/api/deals/*/move')
  await page.getByRole('menuitem', { name: 'Move to Won' }).click()
  expect((await saved).ok()).toBe(true)

  const moved = column(page, 'won').locator(`li[data-deal-id="${deal.id}"]`)
  await expect(moved).toBeVisible()
  await expect(moved).toContainText('100%')
  await expect(moved).toContainText(shortDate(todayIso()))

  await page.goto(`/contacts/${contact.id}`)
  await expect(page.getByRole('heading', { level: 1, name: contact.name })).toBeVisible()
  await expect(page.getByRole('definition').filter({ hasText: /^Customer$/ })).toBeVisible()
  await expect(page.getByText(`Became a customer when ${deal.name} was won`)).toBeVisible()
})

test('a failed move puts the card back and says so', async ({ page, allow }) => {
  allow(/status of 500/)
  const deal = await makeDeal(page.request, { name: unique('Stuck') })
  await page.route('**/api/deals/*/move', (route) =>
    route.fulfill({ status: 500, contentType: 'application/json', body: '{"detail":"Something went wrong."}' }),
  )
  await page.goto('/pipeline')
  await page.getByRole('button', { name: `Actions for ${deal.name}` }).click()
  await page.getByRole('menuitem', { name: 'Move to Qualified' }).click()

  await expect(page.getByText("Couldn't move the deal. Try again.")).toBeVisible()
  await expect(column(page, 'new').locator(`li[data-deal-id="${deal.id}"]`)).toBeVisible()
  await expect(card(page, deal.id)).toContainText('10%')
})

test('the Won footer links to all won deals', async ({ page }) => {
  const board = await getJson<{ columns: Array<{ stage: string; hidden: number }> }>(page.request, '/pipeline')
  const hidden = board.columns.find((c) => c.stage === 'won')?.hidden ?? 0
  expect(hidden).toBeGreaterThan(0)
  await page.goto('/pipeline')
  await column(page, 'won')
    .getByRole('link', { name: `See ${hidden} older deals` })
    .click()
  await expect(page).toHaveURL(/\/deals\?stage=won/)
  await expect(page.getByLabel('Stage')).toHaveValue('won')
})
