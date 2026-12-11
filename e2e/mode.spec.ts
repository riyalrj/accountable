import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { getJson, heading, startIn } from './helpers'

// Light and dark mode (R-MODE-1 to R-MODE-3, decision 11, SC2).

const LIGHT_PAGE = 'rgb(240, 244, 245)'
const DARK_PAGE = 'rgb(4, 35, 46)'
const BLACK = 'rgb(0, 0, 0)'
const MIDNIGHT = 'rgb(7, 59, 76)'
const RAISED = 'rgb(12, 51, 65)'
const SEA_MIST = 'rgb(205, 216, 219)'
const SLATE = 'rgb(82, 112, 122)'
const WHITE = 'rgb(255, 255, 255)'
const GRID = 'rgb(23, 53, 64)'

function toggle(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Dark mode' })
}

function background(locator: Locator) {
  return locator.evaluate((el) => getComputedStyle(el).backgroundColor)
}

test('the toggle switches to dark mode at once and is remembered after a reload', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('recent')).toBeVisible()
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_PAGE)

  // Something set on the page before the click is still there after it, so
  // the switch didn't reload the page.
  await page.evaluate(() => Object.assign(window, { beforeTheClick: true }))
  await toggle(page).click()
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('body')).toHaveCSS('background-color', DARK_PAGE)
  await expect(page.getByRole('navigation', { name: 'Sections' })).toHaveCSS('background-color', BLACK)
  await expect(page.locator('.panel').first()).toHaveCSS('background-color', BLACK)
  expect(await page.evaluate(() => 'beforeTheClick' in window)).toBe(true)

  await page.reload()
  await expect(page.getByTestId('recent')).toBeVisible()
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('body')).toHaveCSS('background-color', DARK_PAGE)

  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Deals' }).click()
  await expect(heading(page, 'Deals')).toBeVisible()
  await expect(page.locator('body')).toHaveCSS('background-color', DARK_PAGE)
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true')

  await toggle(page).click()
  await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_PAGE)
  await page.reload()
  await expect(heading(page, 'Deals')).toBeVisible()
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_PAGE)
})

for (const [stored, color] of [
  ['dark', DARK_PAGE],
  [null, LIGHT_PAGE],
] as const) {
  test(`opens ${stored ?? 'light, with nothing stored,'} before any app code runs`, async ({ page }) => {
    if (stored) await startIn(page, stored)
    // Hold back the app, so only index.html and its stylesheet have run.
    await page.route('**/src/main.tsx', () => {})
    await page.goto('/', { waitUntil: 'commit' })
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe(color)
    expect(await page.evaluate(() => document.documentElement.dataset.theme ?? null)).toBe(stored)
    expect(await page.locator('#root').innerHTML()).toBe('')
  })
}

test('a browser that won’t store the choice opens light and still switches', async ({ page }) => {
  await page.addInitScript(() => {
    const blocked = () => {
      throw new DOMException('Storage is blocked', 'SecurityError')
    }
    Storage.prototype.getItem = blocked
    Storage.prototype.setItem = blocked
  })
  await page.goto('/')
  await expect(page.getByTestId('recent')).toBeVisible()
  await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_PAGE)

  await toggle(page).click()
  await expect(page.locator('body')).toHaveCSS('background-color', DARK_PAGE)
  await toggle(page).click()
  await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_PAGE)

  await toggle(page).click()
  await page.reload()
  await expect(page.getByTestId('recent')).toBeVisible()
  await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_PAGE)
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false')
})

const PAGES: Array<{ name: string; path: (ids: Record<string, number>) => string; ready: (p: Page) => Locator }> = [
  { name: 'dashboard', path: () => '/', ready: (p) => p.getByTestId('recent') },
  { name: 'organizations', path: () => '/organizations', ready: (p) => p.locator('tbody tr').first() },
  { name: 'contacts', path: () => '/contacts', ready: (p) => p.locator('tbody tr').first() },
  { name: 'deals', path: () => '/deals', ready: (p) => p.locator('tbody tr').first() },
  { name: 'pipeline', path: () => '/pipeline', ready: (p) => p.locator('li[data-deal-id]').first() },
  {
    name: 'organization',
    path: (ids) => `/organizations/${ids.organizations}`,
    ready: (p) => p.getByRole('heading', { name: /^Contacts \(\d+\)$/ }),
  },
  {
    name: 'contact',
    path: (ids) => `/contacts/${ids.contacts}`,
    ready: (p) => p.getByRole('form', { name: 'Log activity' }),
  },
  { name: 'deal', path: (ids) => `/deals/${ids.deals}`, ready: (p) => p.getByRole('form', { name: 'Log activity' }) },
]

/** The toggle is on screen, with its bottom edge near the window's. */
async function expectAtTheFoot(page: Page, height: number, where: string) {
  const box = await toggle(page).boundingBox()
  expect(box, where).not.toBeNull()
  const bottom = box!.y + box!.height
  expect(bottom, `the toggle's bottom edge on ${where}`).toBeLessThanOrEqual(height)
  expect(bottom, `the toggle's bottom edge on ${where}`).toBeGreaterThan(height - 40)
}

for (const screen of PAGES) {
  test(`the toggle sits at the foot of the rail on the ${screen.name} page, also after scrolling`, async ({ page }) => {
    const ids: Record<string, number> = {}
    for (const kind of ['organizations', 'contacts', 'deals']) {
      ids[kind] = (await getJson<{ items: Array<{ id: number }> }>(page.request, `/${kind}?size=25`)).items[0].id
    }
    for (const size of [
      { width: 1440, height: 900 },
      { width: 1024, height: 768 },
    ]) {
      await page.setViewportSize(size)
      await page.goto(screen.path(ids))
      await expect(screen.ready(page)).toBeVisible()
      const where = `${screen.name} at ${size.width} px`
      await expect(toggle(page)).toBeVisible()
      await expectAtTheFoot(page, size.height, where)
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await expectAtTheFoot(page, size.height, `${where}, scrolled to the end`)
    }
  })
}

test('Tab reaches the toggle, and Enter and Space switch it', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('recent')).toBeVisible()
  for (let i = 0; i < 12; i++) {
    if (await toggle(page).evaluate((el) => el === document.activeElement)) break
    await page.keyboard.press('Tab')
  }
  await expect(toggle(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.keyboard.press('Space')
  await expect(page.locator('html')).not.toHaveAttribute('data-theme')
  await expect(toggle(page)).toBeFocused()
})

test('everything follows dark mode', async ({ page }) => {
  await startIn(page, 'dark')
  await page.goto('/')
  await expect(page.getByTestId('recent')).toBeVisible()
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  expect(await background(page.getByRole('navigation', { name: 'Sections' }))).toBe(BLACK)
  expect(await background(page.locator('.panel').first())).toBe(BLACK)
  expect(await background(page.locator('.band').first())).toBe(MIDNIGHT)

  // The chart grid, and a chart tooltip.
  const grid = page.locator('.recharts-cartesian-grid line').first()
  expect(await grid.evaluate((el) => getComputedStyle(el).stroke)).toBe(GRID)
  const chart = page.getByRole('img', { name: /^Deals won per month/ })
  await chart.scrollIntoViewIfNeeded()
  const box = (await chart.boundingBox())!
  await page.mouse.move(box.x + box.width - 40, box.y + box.height / 2)
  const tooltip = chart.locator('.recharts-tooltip-wrapper .popover')
  await expect(tooltip).toBeVisible()
  expect(await background(tooltip)).toBe(RAISED)

  // The pipeline: a card, Won and Lost headings, and a card menu.
  await page.goto('/pipeline')
  const card = page.locator('li[data-deal-id]').first()
  await expect(card).toBeVisible()
  expect(await background(card.locator('article, div').first())).toBe(BLACK)
  const won = page.locator('section[data-stage="won"] h2')
  await expect(won).toHaveCSS('background-color', SEA_MIST)
  await expect(won).toHaveCSS('color', MIDNIGHT)
  const lost = page.locator('section[data-stage="lost"] h2')
  await expect(lost).toHaveCSS('background-color', SLATE)
  await expect(lost).toHaveCSS('color', WHITE)
  await card.getByRole('button', { name: /^Actions for/ }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  expect(await background(page.getByRole('menu'))).toBe(RAISED)
  await page.keyboard.press('Escape')

  // A dialog, its date field and its organization picker.
  await page.getByRole('button', { name: 'New deal' }).click()
  const dialog = page.getByRole('dialog', { name: 'New deal' })
  await expect(dialog).toBeVisible()
  expect(await background(dialog)).toBe(BLACK)
  await expect(dialog.locator('input[type="date"]')).toHaveCSS('color-scheme', 'dark')
  await dialog.getByRole('button', { name: /^Organization/ }).click()
  const list = page.getByRole('listbox')
  await expect(list).toBeVisible()
  expect(await list.evaluate((el) => getComputedStyle(el.closest('.popover')!).backgroundColor)).toBe(RAISED)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()

  // A toast.
  const org = (await getJson<{ items: Array<{ id: number }> }>(page.request, '/organizations?size=25')).items[0]
  await page.goto(`/organizations/${org.id}`)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  const toast = page.locator('[data-sonner-toast]').filter({ hasText: 'Organization saved.' })
  await expect(toast).toBeVisible()
  expect(await background(toast)).toBe(RAISED)
})
