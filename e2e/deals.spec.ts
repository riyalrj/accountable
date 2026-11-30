import { expect, reseed, test } from './fixtures'
import { allDeals, choose, getJson, longDate, pick, today } from './helpers'
import type { Page } from '@playwright/test'

test.describe.configure({ mode: 'serial' })
test.beforeAll(() => reseed())

const dealsTable = (page: Page) => page.getByRole('table', { name: 'Deals' })

test('saving without an organization shows a message beside the field', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'New deal' }).click()
  const dialog = page.getByRole('dialog', { name: 'New deal' })
  await dialog.getByLabel('Name').fill('No organization')
  await dialog.getByLabel('Value in US dollars').fill('5000')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Choose an organization', { exact: true })).toBeVisible()
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
})

test('the main contact is disabled until an organization is chosen, then offers only its contacts', async ({
  page,
  api,
}) => {
  const orrin = (await getJson<{ items: { id: number; name: string }[] }>(api, '/api/organizations', { q: 'Orrin' }))
    .items[0]
  const theirs = (await getJson<{ items: { name: string }[] }>(api, '/api/contacts', { organization_id: orrin.id }))
    .items

  await page.goto('/deals')
  await page.getByRole('button', { name: 'New deal' }).click()
  const dialog = page.getByRole('dialog', { name: 'New deal' })
  const mainContact = dialog.getByRole('combobox', { name: /Main contact/ })
  await expect(mainContact).toBeDisabled()
  await pick(dialog, 'Organization', 'orrin', orrin.name)
  await expect(mainContact).toBeEnabled()
  await mainContact.click()
  const options = dialog.getByRole('listbox', { name: /Main contact/ }).getByRole('option')
  await expect(options).toHaveText(theirs.map((c) => c.name).sort((a, b) => a.localeCompare(b)))
  await page.keyboard.press('Escape')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
})

test('choosing a stage fills in its probability, and the table shows the new stage and probability', async ({
  page,
  api,
}) => {
  const [deal] = await allDeals(api, { stage: 'qualified' })
  await page.goto('/deals')
  await page.getByRole('searchbox', { name: 'Search deals' }).fill(deal.name)
  await dealsTable(page)
    .getByRole('button', { name: `Edit ${deal.name}` })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Edit deal' })
  await expect(dialog.getByLabel('Name')).toHaveValue(deal.name)
  await choose(dialog, page, 'Stage', 'Proposal')
  await expect(dialog.getByLabel('Probability (%)')).toHaveValue('50')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  const row = dealsTable(page).getByRole('row').filter({ hasText: deal.name })
  await expect(row).toContainText('Proposal')
  await expect(row).toContainText('50%')
})

test("marking a deal won in the form sets today's close date and makes its contact a customer", async ({
  page,
  api,
}) => {
  const candidates = await allDeals(api, { stage: 'negotiation' })
  let chosen = null
  for (const deal of candidates) {
    if (!deal.contact) continue
    const contact = await getJson<{ status: string }>(api, `/api/contacts/${deal.contact.id}`)
    if (contact.status !== 'customer') {
      chosen = deal
      break
    }
  }
  if (!chosen) {
    // Make one: the sample data always has a negotiation deal with a main contact.
    chosen = candidates.find((d) => d.contact)!
    await api.patch(`/api/contacts/${chosen.contact!.id}`, { data: { status: 'qualified' } })
  }
  const day = await today(api)

  await page.goto(`/deals/${chosen.id}`)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit deal' })
  await choose(dialog, page, 'Stage', 'Won')
  await expect(dialog.getByLabel('Close date')).toHaveValue(day)
  await expect(dialog.getByLabel('Probability (%)')).toHaveValue('100')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('region', { name: 'Details' })).toContainText(longDate(day))

  await page.getByRole('region', { name: 'Details' }).getByRole('link', { name: chosen.contact!.name }).click()
  await expect(page.getByRole('heading', { level: 1, name: chosen.contact!.name })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Customer')
})

test('late deals show a Late badge, and Late only shows only them', async ({ page, api }) => {
  const late = await allDeals(api, { late: true })
  expect(late.length).toBeGreaterThan(0)
  await page.goto('/deals')
  await page.getByText('Late only').click()
  await expect(page).toHaveURL(/late=true/)
  const rows = dealsTable(page).getByRole('row')
  await expect(rows).toHaveCount(late.length + 1)
  for (const deal of late) {
    await expect(rows.filter({ hasText: deal.name })).toContainText('Late')
  }
  await page.getByText('Late only').click()
  await expect(page).not.toHaveURL(/late=true/)
})

test('a deal can be edited and deleted', async ({ page, api }) => {
  const [deal] = await allDeals(api, { stage: 'new' })
  await page.goto('/deals')
  await page.getByRole('searchbox', { name: 'Search deals' }).fill(deal.name)
  await dealsTable(page)
    .getByRole('button', { name: `Edit ${deal.name}` })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Edit deal' })
  await expect(dialog.getByLabel('Name')).toHaveValue(deal.name)
  await dialog.getByLabel('Name').fill(`${deal.name} renamed`)
  await dialog.getByLabel('Value in US dollars').fill('$12,345')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await page.getByRole('searchbox', { name: 'Search deals' }).fill(`${deal.name} renamed`)
  const row = dealsTable(page)
    .getByRole('row')
    .filter({ hasText: `${deal.name} renamed` })
  await expect(row).toContainText('$12,345')

  const preview = await getJson<{ activities: number }>(api, `/api/deals/${deal.id}/delete-preview`)
  await row.getByRole('button', { name: `Delete ${deal.name} renamed` }).click()
  const confirm = page.getByRole('alertdialog', { name: 'Delete deal' })
  const tail = preview.activities
    ? ` This also deletes ${preview.activities === 1 ? '1 activity' : `${preview.activities} activities`}.`
    : ''
  await expect(confirm).toContainText(`Delete ${deal.name} renamed?${tail}`)
  await confirm.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText(`No deals match '${deal.name} renamed'.`)).toBeVisible()
})
