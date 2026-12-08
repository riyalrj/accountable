import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { getJson, makeOrganization, unique } from './helpers'

// SC2, R-TAB-1 to R-TAB-5: add, find, sort, page, edit, refresh and go back,
// on each of the three tables.

interface TableCase {
  path: string
  plural: string
  newButton: string
  dialogTitle: string
  editTitle: string
  saved: string
  /** A heading whose two directions put different rows first. */
  sortHeading: string
  sortKey: string
  fill: (dialog: Locator, name: string, page: Page) => Promise<void>
}

const CASES: TableCase[] = [
  {
    path: '/organizations',
    plural: 'organizations',
    newButton: 'New organization',
    dialogTitle: 'New organization',
    editTitle: 'Edit organization',
    saved: 'Organization saved.',
    sortHeading: 'Open value (USD)',
    sortKey: 'open_value',
    fill: async (dialog, name) => {
      await dialog.getByLabel('Name').fill(name)
      await dialog.getByLabel('Industry').fill('Testing')
      await dialog.getByLabel('Website').fill('www.example.com')
    },
  },
  {
    path: '/contacts',
    plural: 'contacts',
    newButton: 'New contact',
    dialogTitle: 'New contact',
    editTitle: 'Edit contact',
    saved: 'Contact saved.',
    sortHeading: 'Email',
    sortKey: 'email',
    fill: async (dialog, name) => {
      await dialog.getByLabel('Name').fill(name)
      await dialog.getByLabel('Email').fill('tester@example.com')
    },
  },
  {
    path: '/deals',
    plural: 'deals',
    newButton: 'New deal',
    dialogTitle: 'New deal',
    editTitle: 'Edit deal',
    saved: 'Deal saved.',
    sortHeading: 'Value (USD)',
    sortKey: 'value',
    fill: async (dialog, name, page) => {
      const org = await makeOrganization(page.request)
      await dialog.getByLabel('Name').fill(name)
      await dialog.getByLabel('Organization').click()
      await page.getByPlaceholder('Search organizations').fill(org.name)
      await page.getByRole('option', { name: org.name }).click()
      await dialog.getByLabel('Value (USD)').fill('25000')
    },
  },
]

function firstRowName(page: Page) {
  return page.locator('tbody tr').first().getByRole('link').first()
}

for (const t of CASES) {
  test(`${t.plural}: add, search, sort, page, edit, refresh and back`, async ({ page }) => {
    const name = unique('Tables')
    await page.goto(t.path)

    // Add through the form.
    await page.getByRole('button', { name: t.newButton }).click()
    const dialog = page.getByRole('dialog', { name: t.dialogTitle })
    await t.fill(dialog, name, page)
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText(t.saved)).toBeVisible()
    await expect(dialog).toBeHidden()

    // Find it by search.
    const search = page.getByLabel(`Search ${t.plural}`)
    await search.fill(name)
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(firstRowName(page)).toHaveText(name)
    await expect(page.getByTestId('range')).toHaveText('1-1 of 1')
    await page.getByRole('button', { name: 'Clear the search box' }).click()
    await expect(search).toHaveValue('')

    // Sort by a heading twice.
    const heading = page.getByRole('columnheader', { name: t.sortHeading })
    await heading.getByRole('button').click()
    await expect(heading).toHaveAttribute('aria-sort', 'ascending')
    await expect(page).toHaveURL(new RegExp(`sort=${t.sortKey}&dir=asc`))
    const ascFirst = await firstRowName(page).textContent()
    await heading.getByRole('button').click()
    await expect(heading).toHaveAttribute('aria-sort', 'descending')
    await expect(firstRowName(page)).not.toHaveText(ascFirst ?? '')

    // Back returns to the previous view.
    await page.goBack()
    await expect(heading).toHaveAttribute('aria-sort', 'ascending')
    await expect(firstRowName(page)).toHaveText(ascFirst ?? '')

    // Change the page size.
    const { total } = await getJson<{ total: number }>(page.request, `${t.path}?size=25`)
    await page.getByLabel('Rows per page').selectOption('50')
    await expect(page).toHaveURL(/size=50/)
    await expect(page.getByTestId('range')).toHaveText(`1-${Math.min(50, total)} of ${total}`)
    await expect(page.locator('tbody tr')).toHaveCount(Math.min(50, total))

    // Edit it.
    await search.fill(name)
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await page.getByRole('button', { name: `Edit ${name}` }).click()
    const edit = page.getByRole('dialog', { name: t.editTitle })
    await expect(edit.getByLabel('Name')).toHaveValue(name)
    await edit.getByLabel('Name').fill(`${name} edited`)
    await edit.getByRole('button', { name: 'Save' }).click()
    await expect(edit).toBeHidden()
    await expect(firstRowName(page)).toHaveText(`${name} edited`)

    // Refresh: the change, the search and the sort are all kept.
    await page.reload()
    await expect(search).toHaveValue(name)
    await expect(firstRowName(page)).toHaveText(`${name} edited`)
    await expect(heading).toHaveAttribute('aria-sort', 'ascending')

    // A search with no results.
    await search.fill('zz no such record zz')
    await expect(page.getByText(`No ${t.plural} match 'zz no such record zz'.`)).toBeVisible()
    await page.getByRole('button', { name: 'Clear search', exact: true }).click()
    await expect(search).toHaveValue('')
    await expect(page.locator('tbody tr').first()).toBeVisible()
  })
}
