import { expect, reseed, test } from './fixtures'
import type { APIRequestContext, Page } from '@playwright/test'

test.describe.configure({ mode: 'serial' })
test.beforeAll(() => reseed())

async function findOrganization(api: APIRequestContext, name: string) {
  const body = await (await api.get('/api/organizations', { params: { q: name } })).json()
  return body.items.find((o: { name: string }) => o.name === name)
}

function table(page: Page) {
  return page.getByRole('table', { name: 'Organizations' })
}

/** The first column's text, read in one go so the table can't change halfway through. */
async function firstColumn(page: Page): Promise<string[]> {
  const cells = await table(page).locator('tbody tr td:first-child').allInnerTexts()
  return cells.map((text) => text.trim())
}

test('add an organization, find it, change its industry from a suggestion, and see it after a refresh', async ({
  page,
}) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'New organization' }).click()
  const dialog = page.getByRole('dialog', { name: 'New organization' })
  await dialog.getByLabel('Name').fill('Zenith Brewing')
  await dialog.getByLabel(/Website/).fill('zenith.example.com')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Organization saved').first()).toBeVisible()

  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('ZENITH b')
  await expect(page).toHaveURL(/q=ZENITH\+b/)
  await expect(table(page).getByRole('row')).toHaveCount(2)
  await table(page).getByRole('link', { name: 'Zenith Brewing' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Zenith Brewing' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'zenith.example.com' })).toHaveAttribute(
    'href',
    'https://zenith.example.com',
  )
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Edit organization' })
  const industry = edit.getByRole('combobox', { name: /Industry/ })
  await expect(edit.getByLabel('Name')).toHaveValue('Zenith Brewing')
  await industry.fill('Ret')
  await edit.getByRole('option', { name: 'Retail' }).click()
  await expect(industry).toHaveValue('Retail')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit).toBeHidden()

  await page.reload()
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('Retail')
})

test('sort by open value both ways, and the heading shows the direction', async ({ page, api }) => {
  await page.goto('/organizations')
  const heading = table(page).getByRole('columnheader', { name: 'Open value' })
  await heading.getByRole('button').click()
  await expect(heading).toHaveAttribute('aria-sort', 'ascending')
  const ascending = (await (await api.get('/api/organizations', { params: { sort: 'open_value' } })).json()).items
  await expect.poll(() => firstColumn(page)).toEqual(ascending.map((o: { name: string }) => o.name))

  await heading.getByRole('button').click()
  await expect(heading).toHaveAttribute('aria-sort', 'descending')
  const descending = (
    await (await api.get('/api/organizations', { params: { sort: 'open_value', order: 'desc' } })).json()
  ).items
  await expect.poll(() => firstColumn(page)).toEqual(descending.map((o: { name: string }) => o.name))
})

test('Next and Previous move through the pages, and refresh and Back keep search, sort and page', async ({
  page,
  api,
}) => {
  for (let i = 1; i <= 12; i++) {
    await api.post('/api/organizations', { data: { name: `Paging Test ${String(i).padStart(2, '0')}` } })
  }
  const total = (await (await api.get('/api/organizations')).json()).total
  expect(total).toBeGreaterThan(25)

  await page.goto('/organizations')
  const range = page.getByRole('navigation', { name: 'Pages of organizations' })
  await expect(range).toContainText(`1-25 of ${total}`)
  await expect(range.getByRole('button', { name: 'Previous' })).toBeDisabled()
  await range.getByRole('button', { name: 'Next' }).click()
  await expect(range).toContainText(`26-${total} of ${total}`)
  await expect(range.getByRole('button', { name: 'Next' })).toBeDisabled()
  await range.getByRole('button', { name: 'Previous' }).click()
  await expect(range).toContainText(`1-25 of ${total}`)

  // Search, sort and page together.
  await page.getByRole('searchbox', { name: 'Search organizations' }).fill('a')
  await expect(page).toHaveURL(/q=a/)
  const nameHeading = table(page).getByRole('columnheader', { name: 'Name' })
  // Name is the default sort, ascending, so one click reverses it.
  await nameHeading.getByRole('button').click()
  await expect(nameHeading).toHaveAttribute('aria-sort', 'descending')
  await range.getByRole('button', { name: 'Next' }).click()
  await expect(page).toHaveURL(/page=2/)
  // Wait for page 2's rows, not page 1's still on screen while they load.
  await expect(range).toContainText('26-')
  const pageTwo = await firstColumn(page)

  await page.reload()
  await expect(page.getByRole('searchbox', { name: 'Search organizations' })).toHaveValue('a')
  await expect(table(page).getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'descending')
  await expect.poll(() => firstColumn(page)).toEqual(pageTwo)

  await page.goBack()
  await expect(page).not.toHaveURL(/page=2/)
  await expect(page.getByRole('searchbox', { name: 'Search organizations' })).toHaveValue('a')
  await expect(range).toContainText('1-25 of')
})

test('the organization page lists its contacts and deals', async ({ page, api }) => {
  const halden = await findOrganization(api, 'Halden Foods')
  const contacts = (await (await api.get('/api/contacts', { params: { organization_id: halden.id } })).json()).items
  const deals = (await (await api.get('/api/deals', { params: { organization_id: halden.id } })).json()).items
  await page.goto(`/organizations/${halden.id}`)
  const contactTable = page.getByRole('table', { name: 'Contacts at Halden Foods' })
  const dealTable = page.getByRole('table', { name: 'Deals with Halden Foods' })
  for (const contact of contacts)
    await expect(contactTable.getByRole('link', { name: contact.name, exact: true })).toBeVisible()
  for (const deal of deals) await expect(dealTable.getByRole('link', { name: deal.name, exact: true })).toBeVisible()
  await expect(contactTable.getByRole('row')).toHaveCount(contacts.length + 1)
})

test('deleting an organization says what goes, Cancel changes nothing, and Delete removes it all', async ({
  page,
  api,
  consoleWatch,
}) => {
  const halden = await findOrganization(api, 'Halden Foods')
  const preview = await (await api.get(`/api/organizations/${halden.id}/delete-preview`)).json()
  const contacts = (await (await api.get('/api/contacts', { params: { organization_id: halden.id } })).json()).items
  const deals = (await (await api.get('/api/deals', { params: { organization_id: halden.id } })).json()).items

  await page.goto('/organizations')
  await table(page).getByRole('button', { name: 'Delete Halden Foods' }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Delete organization' })
  await expect(dialog).toContainText(
    `Delete Halden Foods? This also deletes ${preview.contacts} contacts, ${preview.deals} deals and ${preview.activities} activities. This can't be undone.`,
  )
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await expect(table(page).getByRole('link', { name: 'Halden Foods' })).toBeVisible()
  expect((await api.get(`/api/organizations/${halden.id}`)).status()).toBe(200)

  await table(page).getByRole('button', { name: 'Delete Halden Foods' }).click()
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(dialog).toBeHidden()
  await expect(table(page).getByRole('link', { name: 'Halden Foods' })).toBeHidden()

  await page.goto('/contacts')
  for (const contact of contacts) {
    await page.getByRole('searchbox', { name: 'Search contacts' }).fill(contact.name)
    await expect(page.getByText(`No contacts match '${contact.name}'.`)).toBeVisible()
  }
  await page.goto('/deals')
  for (const deal of deals) {
    await page.getByRole('searchbox', { name: 'Search deals' }).fill(deal.name)
    await expect(
      page.getByRole('table', { name: 'Deals' }).getByRole('link', { name: deal.name, exact: true }),
    ).toBeHidden()
  }

  consoleWatch.allowHttpStatus(404)
  await page.goto(`/organizations/${halden.id}`)
  await expect(page.getByRole('heading', { name: 'This record no longer exists' })).toBeVisible()
  await page.getByRole('link', { name: 'Back to organizations' }).click()
  await expect(page).toHaveURL(/\/organizations$/)
})
