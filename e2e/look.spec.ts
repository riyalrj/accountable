import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { join } from 'node:path'
import { expect, test } from './fixtures'
import { ROOT, getJson, makeDeal, makeOrganization, startIn, unique } from './helpers'

// SC7, R-A11Y-2, R-A11Y-3, R-MODE-4: axe finds no contrast or labeling
// problems on any page, dialog, menu or picker, in light and dark mode, and
// every screen is saved at two sizes in each mode for checking by eye.

const SCREENS = join(ROOT, 'test-results', 'screens')
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
]
const MODES = ['light', 'dark'] as const

interface Screen {
  name: string
  /** The address, given a sample record of the page's kind. */
  path: (id: number) => string
  kind?: 'organizations' | 'contacts' | 'deals'
  ready: (page: Page) => Locator
}

const SCREEN_LIST: Screen[] = [
  { name: 'dashboard', path: () => '/', ready: (p) => p.getByTestId('recent') },
  { name: 'organizations', path: () => '/organizations', ready: (p) => p.locator('tbody tr').first() },
  { name: 'contacts', path: () => '/contacts', ready: (p) => p.locator('tbody tr').first() },
  { name: 'deals', path: () => '/deals', ready: (p) => p.locator('tbody tr').first() },
  { name: 'pipeline', path: () => '/pipeline', ready: (p) => p.locator('li[data-deal-id]').first() },
  {
    name: 'organization',
    kind: 'organizations',
    path: (id) => `/organizations/${id}`,
    ready: (p) => p.getByRole('heading', { name: /^Contacts \(\d+\)$/ }),
  },
  {
    name: 'contact',
    kind: 'contacts',
    path: (id) => `/contacts/${id}`,
    ready: (p) => p.getByRole('form', { name: 'Log activity' }),
  },
  {
    name: 'deal',
    kind: 'deals',
    path: (id) => `/deals/${id}`,
    ready: (p) => p.getByRole('form', { name: 'Log activity' }),
  },
]

async function firstId(page: Page, kind: string): Promise<number> {
  const list = await getJson<{ items: Array<{ id: number }> }>(page.request, `/${kind}?size=25`)
  return list.items[0].id
}

/** axe's WCAG 2.2 A and AA rules, which include contrast, names and labels. */
async function expectNoAxeProblems(page: Page, where: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const problems = results.violations.map(
    (v) => `${where}: ${v.id} (${v.impact}) ${v.help}\n  ${v.nodes.map((n) => n.target.join(' ')).join('\n  ')}`,
  )
  expect(problems, `axe problems on ${where}`).toEqual([])
}

for (const mode of MODES) {
  test.describe(`in ${mode} mode`, () => {
    test.beforeEach(async ({ page }) => {
      await startIn(page, mode)
    })

    for (const screen of SCREEN_LIST) {
      test(`the ${screen.name} page passes axe and is saved at both sizes`, async ({ page }) => {
        const path = screen.path(screen.kind ? await firstId(page, screen.kind) : 0)
        if (screen.name === 'pipeline') {
          // A long organization name, which a card cuts short.
          const org = await makeOrganization(page.request, { name: unique('Walkthrough Harbor Supply and Logistics') })
          await makeDeal(page.request, { organization_id: org.id, name: unique('Long name') })
        }
        for (const size of SIZES) {
          await page.setViewportSize(size)
          await page.goto(path)
          await expect(screen.ready(page)).toBeVisible()
          await page.evaluate(() => document.fonts.ready)
          await page.screenshot({
            path: join(SCREENS, `${screen.name}-${size.width}-${mode}.png`),
            fullPage: true,
          })
          if (size.width === 1440) await expectNoAxeProblems(page, `${path} in ${mode} mode`)
          // Tables fit their panel down to 1024 px, with no sideways scrolling.
          const overflowing = await page.evaluate(
            () =>
              [...document.querySelectorAll('.overflow-x-auto:has(> table)')].filter(
                (el) => el.scrollWidth > el.clientWidth,
              ).length,
          )
          expect(overflowing, `tables wider than their panel at ${size.width} px`).toBe(0)
          // The page itself never scrolls sideways (the pipeline board scrolls on
          // its own), and nor do the cards in a pipeline column. Headless Chrome
          // hides scrollbars, so this is measured.
          const sideways = await page.evaluate(() => ({
            page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            columns: [...document.querySelectorAll('section[data-stage] ul')].filter(
              (list) => list.parentElement!.scrollWidth > list.parentElement!.clientWidth,
            ).length,
          }))
          expect(sideways, `sideways scrolling at ${size.width} px`).toEqual({ page: 0, columns: 0 })
        }
      })
    }

    test('the dialogs, a card menu, a picker list and the not-found page pass axe', async ({ page, allow }) => {
      const org = await firstId(page, 'organizations')

      await page.goto('/pipeline')
      await expect(page.locator('li[data-deal-id]').first()).toBeVisible()
      // The card menu and the picker list sit on the raised surface, the
      // lowest contrast in dark mode (Plan decision 7).
      await page
        .locator('li[data-deal-id]')
        .first()
        .getByRole('button', { name: /^Actions for/ })
        .click()
      await expect(page.getByRole('menu')).toBeVisible()
      await page.screenshot({ path: join(SCREENS, `card-menu-1440-${mode}.png`) })
      await expectNoAxeProblems(page, `an open card menu in ${mode} mode`)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('menu')).toBeHidden()

      await page.getByRole('button', { name: 'New deal' }).click()
      const dialog = page.getByRole('dialog', { name: 'New deal' })
      await expect(dialog).toBeVisible()
      await page.screenshot({ path: join(SCREENS, `new-deal-dialog-1440-${mode}.png`) })
      await expectNoAxeProblems(page, `the New deal dialog in ${mode} mode`)

      await dialog.getByRole('button', { name: /^Organization/ }).click()
      await expect(page.getByRole('listbox').getByRole('option').first()).toBeVisible()
      await page.screenshot({ path: join(SCREENS, `picker-list-1440-${mode}.png`) })
      await expectNoAxeProblems(page, `an open organization picker in ${mode} mode`)
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()

      await page.goto(`/organizations/${org}`)
      await page.getByRole('button', { name: 'Delete', exact: true }).click()
      const confirm = page.getByRole('alertdialog')
      await expect(confirm.getByText(/This can't be undone\.$/)).toBeVisible()
      await page.screenshot({ path: join(SCREENS, `delete-dialog-1440-${mode}.png`) })
      await expectNoAxeProblems(page, `the delete dialog in ${mode} mode`)
      await confirm.getByRole('button', { name: 'Cancel' }).click()

      allow('/api/deals/999999')
      await page.goto('/deals/999999')
      await expect(page.getByText("This deal doesn't exist. It may have been deleted.")).toBeVisible()
      await expectNoAxeProblems(page, `the not-found page in ${mode} mode`)
    })
  })
}
