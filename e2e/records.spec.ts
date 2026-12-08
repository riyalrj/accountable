import { expect, test } from './fixtures'
import { getJson, makeContact, makeDeal, makeOrganization, unique } from './helpers'

// SC3, R-PAGE-1 to R-PAGE-5.

test('the status filter shows its counts and filters the contacts', async ({ page }) => {
  await page.goto('/contacts')
  const { counts } = await getJson<{ counts: Record<string, number> }>(page.request, '/contacts')
  const filters = page.getByRole('group', { name: 'Filter by status' })
  await expect(filters.getByRole('button', { name: `All ${counts.all}` })).toHaveAttribute('aria-pressed', 'true')

  await filters.getByRole('button', { name: `Leads ${counts.lead}` }).click()
  await expect(page).toHaveURL(/status=lead/)
  await expect(filters.getByRole('button', { name: /^Leads/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('range')).toHaveText(new RegExp(`of ${counts.lead}$`))
  const statuses = await page.locator('tbody tr td:nth-child(2)').allTextContents()
  expect(statuses.length).toBeGreaterThan(0)
  expect(new Set(statuses)).toEqual(new Set(['Lead']))

  await filters.getByRole('button', { name: `Customers ${counts.customer}` }).click()
  await expect(page.getByTestId('range')).toHaveText(new RegExp(`of ${counts.customer}$`))
})

test('an organization page shows its contacts and deals, and adds a linked contact', async ({ page }) => {
  const org = await makeOrganization(page.request, { industry: 'Logistics', notes: 'Met at the fair.' })
  const contact = await makeContact(page.request, { organization_id: org.id, job_title: 'Buyer' })
  const deal = await makeDeal(page.request, { organization_id: org.id, contact_id: contact.id })

  await page.goto(`/organizations/${org.id}`)
  await expect(page.getByRole('heading', { level: 1, name: org.name })).toBeVisible()
  await expect(page.getByText('Met at the fair.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Contacts (1)' })).toBeVisible()
  await expect(page.getByRole('link', { name: contact.name })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Deals (1)' })).toBeVisible()
  await expect(page.getByRole('link', { name: deal.name })).toBeVisible()

  const name = unique('Linked')
  await page.getByRole('button', { name: 'Add contact' }).click()
  const dialog = page.getByRole('dialog', { name: 'New contact' })
  await expect(dialog.getByLabel('Organization')).toHaveText(org.name)
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Contacts (2)' })).toBeVisible()
  await page.getByRole('link', { name }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  await expect(page.getByRole('link', { name: org.name })).toBeVisible()
})

test('a contact saves without an organization; a new deal needs one', async ({ page }) => {
  const name = unique('Solo')
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'New contact' }).click()
  const contactDialog = page.getByRole('dialog', { name: 'New contact' })
  await contactDialog.getByLabel('Name').fill(name)
  await contactDialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Contact saved.')).toBeVisible()
  await page.getByLabel('Search contacts').fill(name)
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody tr').first()).toContainText('No organization')

  await page.goto('/deals')
  await page.getByRole('button', { name: 'New deal' }).click()
  const dealDialog = page.getByRole('dialog', { name: 'New deal' })
  await dealDialog.getByLabel('Name').fill(unique('Orphan'))
  await dealDialog.getByRole('button', { name: 'Save' }).click()
  await expect(dealDialog.getByText('Choose an organization.')).toBeVisible()
  await expect(dealDialog).toBeVisible()
})

test('a link to a deleted deal shows the not-found message', async ({ page, allow }) => {
  const deal = await makeDeal(page.request)
  const gone = await page.request.delete(`/api/deals/${deal.id}`)
  expect(gone.status()).toBe(204)
  allow(`/api/deals/${deal.id}`)

  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByText("This deal doesn't exist. It may have been deleted.")).toBeVisible()
  await page.getByRole('link', { name: 'Back to Deals' }).click()
  await expect(page).toHaveURL(/\/deals$/)
})

test('an unknown address shows the not-found page', async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page.getByText("There's no page at this address.")).toBeVisible()
})
