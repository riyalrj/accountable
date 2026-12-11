import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { getJson, heading, makeOrganization, startIn, unique } from './helpers'

// Light and dark mode (R-MODE-1 to R-MODE-3, decision 11, SC2).

const LIGHT_PAGE = 'rgb(240, 244, 245)'
const DARK_PAGE = 'rgb(4, 35, 46)'
const BLACK = 'rgb(0, 0, 0)'
const MIDNIGHT = 'rgb(7, 59, 76)'
const RAISED = 'rgb(12, 51, 65)'
const GRID = 'rgb(23, 53, 64)'

function toggle(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Dark mode' })
}

function background(locator: Locator) {
  return locator.evaluate((el) => getComputedStyle(el).backgroundColor)
}

/** "#073b4c" as red, green and blue from 0 to 255. */
function fromHex(hex: string): number[] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

function rgb(hex: string): string {
  return `rgb(${fromHex(hex).join(', ')})`
}

/** A computed color from 0 to 255. Chrome gives a color-mix() as color(srgb ...). */
function channels(value: string): number[] {
  const srgb = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/.exec(value)
  if (srgb) return srgb.slice(1, 4).map((v) => Number(v) * 255)
  const plain = /^rgba?\((\d+), (\d+), (\d+)/.exec(value)
  if (plain) return plain.slice(1, 4).map(Number)
  throw new Error(`Can't read the color ${value}`)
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

test('in a window shorter than the rail, the foot of the rail is reached by scrolling', async ({ page }) => {
  // About a laptop at 150% zoom. The rail needs about 530 px.
  const height = 400
  await page.setViewportSize({ width: 1280, height })
  const sections = page.getByRole('navigation', { name: 'Sections' })
  for (const [path, ready] of [
    ['/deals', page.locator('tbody tr').first()],
    ['/pipeline', page.locator('li[data-deal-id]').first()],
  ] as const) {
    await page.goto(path)
    await expect(ready).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    for (const [name, item] of [
      ['the Pipeline link', sections.getByRole('link', { name: 'Pipeline' })],
      ['the toggle', toggle(page)],
    ] as const) {
      const box = (await item.boundingBox())!
      expect(box.y, `the top of ${name} on ${path}`).toBeGreaterThanOrEqual(0)
      expect(box.y + box.height, `the bottom of ${name} on ${path}`).toBeLessThanOrEqual(height)
    }
  }
  await toggle(page).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

type StageColors = [key: string, name: string, color: string, headingFill: string, headingText: string]

const SAME_IN_BOTH: StageColors[] = [
  ['new', 'New', '#06d6a0', '#06d6a0', '#073b4c'],
  ['qualified', 'Qualified', '#ffc145', '#ffc145', '#073b4c'],
  ['proposal', 'Proposal', '#f78c6b', '#f78c6b', '#073b4c'],
  ['negotiation', 'Negotiation', '#118ab2', '#0f7799', '#ffffff'],
]

/** Spec 3.8 and decision 12: the stage colors, the panel that tags mix into,
 * and how much of its color a tag takes, in each mode. */
const STAGE_LOOK = {
  light: {
    panel: '#ffffff',
    tint: 0.15,
    stages: [
      ...SAME_IN_BOTH,
      ['won', 'Won', '#073b4c', '#073b4c', '#ffffff'],
      ['lost', 'Lost', '#cdd8db', '#cdd8db', '#073b4c'],
    ],
  },
  dark: {
    panel: '#000000',
    tint: 0.25,
    stages: [
      ...SAME_IN_BOTH,
      ['won', 'Won', '#cdd8db', '#cdd8db', '#073b4c'],
      ['lost', 'Lost', '#52707a', '#52707a', '#ffffff'],
    ],
  },
} satisfies Record<string, { panel: string; tint: number; stages: StageColors[] }>

const STATUS_COLORS = [
  ['lead', 'Lead', '#f78c6b'],
  ['qualified', 'Qualified', '#ffc145'],
  ['customer', 'Customer', '#06d6a0'],
] as const

for (const mode of ['light', 'dark'] as const) {
  test(`stage headings and tags take their ${mode} colors`, async ({ page }) => {
    const { panel, tint, stages } = STAGE_LOOK[mode]
    await startIn(page, mode)

    await page.goto('/pipeline')
    await expect(page.locator('li[data-deal-id]').first()).toBeVisible()
    for (const [key, , , fill, text] of stages) {
      const stageHeading = page.locator(`section[data-stage="${key}"] h2`)
      await expect(stageHeading, `the ${key} heading`).toHaveCSS('background-color', rgb(fill))
      await expect(stageHeading, `the ${key} heading`).toHaveCSS('color', rgb(text))
    }

    // A tag is its color mixed into the panel.
    async function expectTag(path: string, name: string, color: string) {
      await page.goto(path)
      const tag = page.locator('tbody .tag', { hasText: name }).first()
      await expect(tag).toBeVisible()
      const want = fromHex(color).map((c, i) => c * tint + fromHex(panel)[i] * (1 - tint))
      const got = channels(await background(tag))
      got.forEach((c, i) =>
        expect(Math.abs(c - want[i]), `a ${name} tag: ${got} against ${want}`).toBeLessThanOrEqual(1),
      )
    }
    for (const [key, name, color] of stages) await expectTag(`/deals?stage=${key}`, name, color)
    for (const [key, name, color] of STATUS_COLORS) await expectTag(`/contacts?status=${key}`, name, color)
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

  // The pipeline: a card and its menu. The stage headings have their own test.
  await page.goto('/pipeline')
  const card = page.locator('li[data-deal-id]').first()
  await expect(card).toBeVisible()
  expect(await background(card.locator('article, div').first())).toBe(BLACK)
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

  // A toast, from saving an organization made for this test.
  const org = await makeOrganization(page.request, { name: unique('Dark mode toast') })
  await page.goto(`/organizations/${org.id}`)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  const toast = page.locator('[data-sonner-toast]').filter({ hasText: 'Organization saved.' })
  await expect(toast).toBeVisible()
  expect(await background(toast)).toBe(RAISED)
})
