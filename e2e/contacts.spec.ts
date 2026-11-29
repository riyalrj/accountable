import { expect, reseed, test } from './fixtures'
import { allDeals, busyContact, getJson, pick } from './helpers'
import type { Page } from '@playwright/test'

test.describe.configure({ mode: 'serial' })
test.beforeAll(() => reseed())

const contactsTable = (page: Page) => page.getByRole('table', { name: 'Contacts' })

test('a lead with no organization saves, and shows under the Lead filter', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'New contact' }).click()
  const dialog = page.getByRole('dialog', { name: 'New contact' })
  await dialog.getByLabel('Name').fill('Robin Quill')
  await dialog.getByLabel(/Email/).fill('robin.quill@example.com')
  await expect(dialog.getByRole('combobox', { name: 'Status' })).toHaveText('Lead')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Contact saved').first()).toBeVisible()

  await page.getByRole('radiogroup', { name: 'Status' }).getByRole('radio', { name: 'Lead' }).click()
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('robin q')
  const row = contactsTable(page).getByRole('row').filter({ hasText: 'Robin Quill' })
  await expect(row).toContainText('None')
  await expect(row).toContainText('Lead')
})

test('each status filter shows only its rows', async ({ page, api }) => {
  await page.goto('/contacts')
  for (const [label, status] of [
    ['Lead', 'lead'],
    ['Qualified', 'qualified'],
    ['Customer', 'customer'],
  ]) {
    const total = (await getJson<{ total: number }>(api, '/api/contacts', { status })).total
    await page.getByRole('radiogroup', { name: 'Status' }).getByRole('radio', { name: label }).click()
    await expect(page).toHaveURL(new RegExp(`status=${status}`))
    await expect(page.getByRole('navigation', { name: 'Pages of contacts' })).toContainText(`of ${total}`)
    const statusCells = contactsTable(page).getByRole('row').locator('td:nth-child(6)')
    await expect
      .poll(async () => [...new Set((await statusCells.allInnerTexts()).map((t) => t.trim()))])
      .toEqual([label])
  }
  await page.getByRole('radiogroup', { name: 'Status' }).getByRole('radio', { name: 'All' }).click()
  await expect(page).not.toHaveURL(/status=/)
})

test('a bad email shows a message beside the field, and the form stays open', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'New contact' }).click()
  const dialog = page.getByRole('dialog', { name: 'New contact' })
  await dialog.getByLabel('Name').fill('Bad Email')
  await dialog.getByLabel(/Email/).fill('bad-email@nowhere')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Enter a valid email address, such as name@example.com')).toBeVisible()
  await expect(dialog.getByLabel(/Email/)).toHaveAttribute('aria-invalid', 'true')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
})

test('changing the organization of a main contact warns, then leaves their deals with no main contact', async ({
  page,
  api,
}) => {
  const { contact, deals } = await busyContact(api, 2)
  const others = (await getJson<{ items: { id: number; name: string }[] }>(api, '/api/organizations', { page_size: 100 })).items
  const target = others.find((o) => o.id !== contact.organization!.id)!

  await page.goto(`/contacts/${contact.id}`)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit contact' })
  await expect(dialog.getByLabel('Name')).toHaveValue(contact.name)
  await pick(dialog, /Organization/, target.name, target.name)
  await expect(dialog.getByRole('alert')).toHaveText(
    `${contact.name} is the main contact on ${deals.length} deals at ${contact.organization!.name}. Saving removes them from those deals.`,
  )
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  for (const deal of deals) {
    const after = await getJson<{ contact: unknown }>(api, `/api/deals/${deal.id}`)
    expect(after.contact).toBeNull()
  }
  await expect(page.getByRole('region', { name: 'Deals' }).getByText('No deals yet.')).toBeVisible()
})

test('deleting a contact counts their activities, and their deals stay with no main contact', async ({ page, api }) => {
  const { contact, deals, activities } = await busyContact(api, 1, 1)
  await page.goto('/contacts')
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill(contact.name)
  await contactsTable(page).getByRole('button', { name: `Delete ${contact.name}` }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Delete contact' })
  const activityText = activities === 1 ? '1 activity' : `${activities} activities`
  const dealText = deals.length === 1 ? 'Their 1 deal stays' : `Their ${deals.length} deals stay`
  await expect(dialog).toContainText(
    `Delete ${contact.name}? This also deletes ${activityText}. ${dealText} with ${contact.organization!.name}, with no main contact.`,
  )
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText(`No contacts match '${contact.name}'.`)).toBeVisible()

  const remaining = await allDeals(api, { organization_id: contact.organization!.id })
  for (const deal of deals) {
    const still = remaining.find((d) => d.id === deal.id)
    expect(still, deal.name).toBeTruthy()
    expect(still!.contact).toBeNull()
  }
  await page.goto('/deals')
  await page.getByRole('searchbox', { name: 'Search deals' }).fill(deals[0].name)
  const row = page.getByRole('table', { name: 'Deals' }).getByRole('row').filter({ hasText: deals[0].name })
  await expect(row).toContainText('None')
})
