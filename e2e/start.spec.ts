import { expect, reseed, test } from './fixtures'
import { getJson, money } from './helpers'

test.describe.configure({ mode: 'serial' })
test.beforeAll(() => reseed())

test('opening the app lands on the dashboard, filled in with the sample data', async ({ page, api }) => {
  const data = await getJson<{ revenue_this_month: number; open_value: number }>(api, '/api/dashboard')
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
  const hero = page.getByRole('region', { name: 'Sales this month' })
  await expect(hero).toContainText(money(data.revenue_this_month))
  await expect(hero).toContainText(money(data.open_value))
  await expect(page.getByRole('region', { name: 'Overdue' }).getByRole('listitem')).not.toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Coming up' }).getByRole('listitem')).not.toHaveCount(0)
})

test('Organizations, Contacts, Deals and Pipeline each show sample records, and the sidebar marks the section', async ({
  page,
}) => {
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Sections' })
  await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')

  for (const [section, table] of [
    ['Organizations', 'Organizations'],
    ['Contacts', 'Contacts'],
    ['Deals', 'Deals'],
  ]) {
    await nav.getByRole('link', { name: section }).click()
    await expect(nav.getByRole('link', { name: section })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('heading', { level: 1, name: section })).toBeVisible()
    await expect.poll(() => page.getByRole('table', { name: table }).getByRole('row').count()).toBeGreaterThan(10)
  }

  await nav.getByRole('link', { name: 'Pipeline' }).click()
  await expect(nav.getByRole('link', { name: 'Pipeline' })).toHaveAttribute('aria-current', 'page')
  for (const stage of ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']) {
    await expect(
      page
        .getByRole('list', { name: `${stage} deals` })
        .getByRole('button')
        .first(),
    ).toBeVisible()
  }
})
