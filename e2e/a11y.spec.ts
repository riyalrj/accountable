import AxeBuilder from '@axe-core/playwright'
import { expect, reseed, test } from './fixtures'
import { allDeals, getJson } from './helpers'
import type { Page } from '@playwright/test'

test.describe.configure({ mode: 'serial' })
test.beforeAll(() => reseed())

async function expectNoViolations(page: Page, include?: string) {
  let builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
  if (include) builder = builder.include(include)
  const results = await builder.analyze()
  const summary = results.violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    nodes: v.nodes.slice(0, 5).map((n) => `${n.target.join(' ')}: ${n.failureSummary?.split('\n')[1] ?? ''}`),
  }))
  expect(summary).toEqual([])
}

const PAGES: [string, string, string][] = [
  ['the dashboard', '/', 'Dashboard'],
  ['the organizations table', '/organizations', 'Organizations'],
  ['the contacts table', '/contacts', 'Contacts'],
  ['the deals table', '/deals', 'Deals'],
  ['the pipeline', '/pipeline', 'Pipeline'],
]

for (const [label, path, heading] of PAGES) {
  test(`axe finds nothing on ${label}`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    await page.waitForLoadState('networkidle')
    await expectNoViolations(page)
  })
}

test('axe finds nothing on the three record pages', async ({ page, api }) => {
  const organization = (await getJson<{ items: { id: number; name: string }[] }>(api, '/api/organizations')).items[0]
  const deal = (await allDeals(api, { stage: 'proposal' })).find((d) => d.contact)!
  for (const path of [`/organizations/${organization.id}`, `/contacts/${deal.contact!.id}`, `/deals/${deal.id}`]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    await expectNoViolations(page)
  }
})

test('axe finds nothing on an open deal form or an open delete dialog', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'New deal' }).click()
  await expect(page.getByRole('dialog', { name: 'New deal' }).getByLabel('Name')).toBeVisible()
  await expectNoViolations(page)
  await page.keyboard.press('Escape')

  await page
    .getByRole('table', { name: 'Deals' })
    .getByRole('button', { name: /^Delete / })
    .first()
    .click()
  const dialog = page.getByRole('alertdialog', { name: 'Delete deal' })
  await expect(dialog.getByRole('button', { name: 'Delete' })).toBeEnabled()
  await expectNoViolations(page)
})

test('late and overdue items say so in words', async ({ page, api }) => {
  const late = await allDeals(api, { late: true })
  await page.goto('/deals?late=true')
  for (const deal of late) {
    await expect(
      page.getByRole('table', { name: 'Deals' }).getByRole('row').filter({ hasText: deal.name }),
    ).toContainText('Late')
  }
  await page.goto('/')
  const overdue = page.getByRole('region', { name: 'Overdue' }).getByRole('listitem')
  const count = await overdue.count()
  expect(count).toBeGreaterThan(0)
  for (let i = 0; i < count; i++) await expect(overdue.nth(i)).toContainText(/overdue/)
})
