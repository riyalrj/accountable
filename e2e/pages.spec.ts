import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { makeActivity, makeContact, makeDeal, makeOrganization, unique } from './helpers'

// SC9, the automated part: every page and every dialog opens with no console
// errors. The fixture fails the test on any console or page error.

/** Opens a dialog with its button, checks it, and closes it with Escape. */
async function openAndClose(
  page: Page,
  button: Locator,
  dialogName: string | RegExp,
  role: 'dialog' | 'alertdialog' = 'dialog',
) {
  await button.click()
  const dialog = page.getByRole(role, { name: dialogName })
  await expect(dialog).toBeVisible()
  if (role === 'alertdialog') await expect(dialog.getByText(/This can't be undone\.$/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
}

test('every section opens with its New dialog', async ({ page }) => {
  const sections: Array<[string, string, string]> = [
    ['/', 'New deal', 'New deal'],
    ['/organizations', 'New organization', 'New organization'],
    ['/contacts', 'New contact', 'New contact'],
    ['/deals', 'New deal', 'New deal'],
    ['/pipeline', 'New deal', 'New deal'],
  ]
  for (const [path, button, dialog] of sections) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await openAndClose(page, page.getByRole('button', { name: button, exact: true }), dialog)
  }

  // Each column's Add deal button opens the form at that stage.
  await openAndClose(page, page.getByRole('button', { name: 'Add deal in Negotiation' }), 'New deal')
})

test('each record page opens with its Edit and Delete dialogs', async ({ page }) => {
  const org = await makeOrganization(page.request, { name: unique('Pages Org') })
  const contact = await makeContact(page.request, { name: unique('Pages Contact'), organization_id: org.id })
  const deal = await makeDeal(page.request, {
    name: unique('Pages Deal'),
    organization_id: org.id,
    contact_id: contact.id,
  })
  await makeActivity(page.request, { contact_id: contact.id, description: unique('Pages call') })

  await page.goto(`/organizations/${org.id}`)
  await expect(page.getByRole('heading', { level: 1, name: org.name })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Contacts (1)' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Deals (1)' })).toBeVisible()
  await openAndClose(page, page.getByRole('button', { name: 'Edit', exact: true }), 'Edit organization')
  await openAndClose(
    page,
    page.getByRole('button', { name: 'Delete', exact: true }),
    `Delete ${org.name}?`,
    'alertdialog',
  )
  await openAndClose(page, page.getByRole('button', { name: 'Add contact' }), 'New contact')
  await openAndClose(page, page.getByRole('button', { name: 'Add deal' }), 'New deal')

  await page.goto(`/contacts/${contact.id}`)
  await expect(page.getByRole('heading', { level: 1, name: contact.name })).toBeVisible()
  await openAndClose(page, page.getByRole('button', { name: 'Edit', exact: true }), 'Edit contact')
  await openAndClose(
    page,
    page.getByRole('button', { name: 'Delete', exact: true }),
    `Delete ${contact.name}?`,
    'alertdialog',
  )
  // The activity's own dialogs.
  await openAndClose(page, page.getByRole('button', { name: /^Edit activity/ }).first(), 'Edit activity')
  await openAndClose(
    page,
    page.getByRole('button', { name: /^Delete activity/ }).first(),
    'Delete this activity?',
    'alertdialog',
  )

  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible()
  await openAndClose(page, page.getByRole('button', { name: 'Edit', exact: true }), 'Edit deal')
  await openAndClose(
    page,
    page.getByRole('button', { name: 'Delete', exact: true }),
    `Delete ${deal.name}?`,
    'alertdialog',
  )
})

test('the table rows open their Edit and Delete dialogs', async ({ page }) => {
  const org = await makeOrganization(page.request, { name: unique('Row Org') })
  const contact = await makeContact(page.request, { name: unique('Row Contact') })
  const deal = await makeDeal(page.request, { name: unique('Row Deal') })
  const rows: Array<[string, string, string]> = [
    ['/organizations', org.name, 'Edit organization'],
    ['/contacts', contact.name, 'Edit contact'],
    ['/deals', deal.name, 'Edit deal'],
  ]
  for (const [path, name, edit] of rows) {
    await page.goto(`${path}?q=${encodeURIComponent(name)}`)
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await openAndClose(page, page.getByRole('button', { name: `Edit ${name}` }), edit)
    await openAndClose(page, page.getByRole('button', { name: `Delete ${name}` }), `Delete ${name}?`, 'alertdialog')
  }
})

test('an unknown address shows the not-found page', async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: /Dashboard/ }).first()).toBeVisible()
})
