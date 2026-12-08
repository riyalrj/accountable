import { expect, test } from './fixtures'
import { makeActivity, makeContact, makeDeal, makeOrganization } from './helpers'

// SC2, R-DEL-1 to R-DEL-4: deleting asks first, names the record, gives the
// counts, and keeps or removes linked records as the spec says.

test('deleting an organization keeps its contacts and deals', async ({ page }) => {
  const org = await makeOrganization(page.request)
  const ana = await makeContact(page.request, { organization_id: org.id })
  await makeContact(page.request, { organization_id: org.id })
  const deal = await makeDeal(page.request, { organization_id: org.id })

  await page.goto(`/organizations?q=${encodeURIComponent(org.name)}`)
  const deleteButton = page.getByRole('button', { name: `Delete ${org.name}` })
  await deleteButton.click()
  const dialog = page.getByRole('alertdialog', { name: `Delete ${org.name}?` })
  await expect(dialog).toContainText(
    "Its 2 contacts and 1 deal will be kept, with no organization. This can't be undone.",
  )
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()

  // Escape cancels.
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('link', { name: org.name })).toBeVisible()

  await deleteButton.click()
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Organization deleted.')).toBeVisible()
  await expect(page.getByText(`No organizations match '${org.name}'.`)).toBeVisible()

  await page.goto(`/contacts/${ana.id}`)
  await expect(page.getByRole('heading', { level: 1, name: ana.name })).toBeVisible()
  await expect(page.getByRole('definition').filter({ hasText: 'No organization' })).toBeVisible()
  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible()
  await expect(page.getByRole('definition').filter({ hasText: 'No organization' })).toBeVisible()
})

test('deleting a contact removes their activities and keeps their deal', async ({ page }) => {
  const org = await makeOrganization(page.request)
  const contact = await makeContact(page.request, { organization_id: org.id })
  await makeActivity(page.request, { contact_id: contact.id })
  const deal = await makeDeal(page.request, { organization_id: org.id, contact_id: contact.id })

  await page.goto(`/contacts/${contact.id}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  const dialog = page.getByRole('alertdialog', { name: `Delete ${contact.name}?` })
  await expect(dialog).toContainText(
    `The 1 activity logged on this contact will be deleted. The 1 deal where ${contact.name} is the main contact will be kept, with no main contact. This can't be undone.`,
  )
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Contact deleted.')).toBeVisible()
  await expect(page).toHaveURL(/\/contacts$/)

  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByRole('definition').filter({ hasText: 'No main contact' })).toBeVisible()
})

test('deleting a deal keeps the "became a customer" entry', async ({ page }) => {
  const org = await makeOrganization(page.request)
  const contact = await makeContact(page.request, { organization_id: org.id })
  const deal = await makeDeal(page.request, { organization_id: org.id, contact_id: contact.id })
  await makeActivity(page.request, { deal_id: deal.id })
  const won = await page.request.patch(`/api/deals/${deal.id}`, { data: { stage: 'won' } })
  expect(won.ok()).toBe(true)

  await page.goto(`/deals?q=${encodeURIComponent(deal.name)}`)
  await page.getByRole('button', { name: `Delete ${deal.name}` }).click()
  const dialog = page.getByRole('alertdialog', { name: `Delete ${deal.name}?` })
  await expect(dialog).toContainText("Its 1 activity and 1 stage change will be deleted too. This can't be undone.")
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Deal deleted.')).toBeVisible()
  await expect(page.getByText(`No deals match '${deal.name}'.`)).toBeVisible()

  await page.goto(`/contacts/${contact.id}`)
  await expect(page.getByText(`Became a customer when ${deal.name} was won`)).toBeVisible()
})
