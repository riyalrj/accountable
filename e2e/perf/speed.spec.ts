import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'
import { getJson } from '../helpers'

// SC8, R-PERF-1, R-PERF-2, on the large dataset (3,000 organizations, 6,000
// contacts, 5,000 deals): the screen answers within 300 ms.

const LIMIT_MS = 300

interface Timer {
  start: number
  end: number
  selector: string
  includes: string | null
  differsFrom: string | null
}

declare global {
  interface Window {
    __timer: Timer
  }
}

/** Times in the page itself, so Playwright's own round trips don't count.
 * The clock starts at a key press or click (the last key press, when typing)
 * and stops when the watched element first shows the expected text. */
function installTimer(page: Page) {
  return page.addInitScript(() => {
    const timer: Timer = { start: 0, end: 0, selector: '', includes: null, differsFrom: null }
    window.__timer = timer
    const matches = () => {
      const text = document.querySelector(timer.selector)?.textContent ?? null
      if (text === null) return false
      if (timer.includes !== null && !text.includes(timer.includes)) return false
      if (timer.differsFrom !== null && text === timer.differsFrom) return false
      return true
    }
    const begin = () => {
      if (timer.selector && !timer.end) timer.start = performance.now()
    }
    document.addEventListener('keydown', begin, { capture: true })
    document.addEventListener('pointerdown', begin, { capture: true })
    new MutationObserver(() => {
      if (timer.start && !timer.end && matches()) timer.end = performance.now()
    }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true })
  })
}

async function arm(page: Page, selector: string, want: { includes?: string; differsFrom?: string }) {
  await page.evaluate(
    ([selector, includes, differsFrom]) => {
      Object.assign(window.__timer, { start: 0, end: 0, selector, includes, differsFrom })
    },
    [selector, want.includes ?? null, want.differsFrom ?? null] as const,
  )
}

async function elapsed(page: Page, what: string): Promise<number> {
  await expect
    .poll(() => page.evaluate(() => window.__timer.end), { message: `waiting for ${what}`, timeout: 10_000 })
    .toBeGreaterThan(0)
  const ms = Math.round(await page.evaluate(() => window.__timer.end - window.__timer.start))
  test.info().annotations.push({ type: 'timing', description: `${what}: ${ms} ms` })
  console.log(`${what}: ${ms} ms`)
  return ms
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

/** One try can be thrown off by garbage collection or a busy computer, so
 * each timed step runs five times and the median is checked, as the API speed
 * tests do. A real slowdown is slow on every try, so it still fails. */
async function medianOfFive(what: string, step: (attempt: number) => Promise<number>): Promise<number> {
  const times: number[] = []
  for (let attempt = 1; attempt <= 5; attempt++) times.push(await step(attempt))
  const typical = median(times)
  test
    .info()
    .annotations.push({ type: 'timing', description: `${what}: median of ${times.join(', ')} = ${typical} ms` })
  console.log(`${what}: median ${typical} ms`)
  return typical
}

interface Listing {
  items: Array<{ name: string }>
  total: number
}

const TABLES = [
  { kind: 'organizations', plural: 'organizations', sortBy: 'industry', sortLabel: 'Industry' },
  { kind: 'contacts', plural: 'contacts', sortBy: 'job_title', sortLabel: 'Job title' },
  { kind: 'deals', plural: 'deals', sortBy: 'value', sortLabel: 'Value (USD)' },
] as const

for (const table of TABLES) {
  test(`searching and sorting ${table.plural} take under ${LIMIT_MS} ms`, async ({ page }) => {
    await installTimer(page)
    // Search for the last name in the list, so the rows change completely.
    const last = await getJson<Listing>(page.request, `/${table.kind}?size=25&sort=name&dir=desc`)
    const q = last.items[0].name
    const found = await getJson<Listing>(page.request, `/${table.kind}?size=25&q=${encodeURIComponent(q)}`)
    const sorted = await getJson<Listing>(page.request, `/${table.kind}?size=25&sort=${table.sortBy}&dir=asc`)

    // Each try starts from a freshly loaded page.
    const search = `${table.plural}: search results after the last key`
    const searching = await medianOfFive(search, async (attempt) => {
      await page.goto(`/${table.kind}`)
      await expect(page.locator('tbody tr').first()).toBeVisible()
      await arm(page, 'tbody tr:first-child', { includes: found.items[0].name })
      await page.getByRole('searchbox', { name: `Search ${table.plural}` }).pressSequentially(q, { delay: 40 })
      await expect(page.getByTestId('range')).toHaveText(new RegExp(`of ${found.total.toLocaleString('en-US')}$`))
      return elapsed(page, `${search} (try ${attempt})`)
    })
    expect(searching).toBeLessThan(LIMIT_MS)

    // Sorting the whole table by another column.
    const sort = `${table.plural}: sorted by ${table.sortLabel}`
    const sorting = await medianOfFive(sort, async (attempt) => {
      await page.goto(`/${table.kind}`)
      await expect(page.locator('tbody tr').first()).toBeVisible()
      await arm(page, 'tbody tr:first-child', { includes: sorted.items[0].name })
      await page.getByRole('button', { name: table.sortLabel, exact: true }).click()
      await expect(page.getByRole('columnheader', { name: table.sortLabel })).toHaveAttribute('aria-sort', 'ascending')
      return elapsed(page, `${sort} (try ${attempt})`)
    })
    expect(sorting).toBeLessThan(LIMIT_MS)
  })
}

/** The number of cards on the board, from the column headings. */
async function boardCount(page: Page): Promise<number> {
  const counts = await page.locator('section[data-stage] h2 .num').allTextContents()
  return counts.reduce((sum, text) => sum + Number(text.replace(/\D/g, '')), 0)
}

test(`the board holds about 1,000 cards and a keyboard move updates the totals within ${LIMIT_MS} ms`, async ({
  page,
}) => {
  await installTimer(page)
  await page.goto('/pipeline')
  await expect(page.locator('li[data-deal-id]').first()).toBeVisible()
  // Each column draws only the cards in view, so this adds up the counts in
  // the column headings; the next test checks every card can be reached.
  expect(await boardCount(page)).toBeGreaterThanOrEqual(1000)

  const live = page.locator('[id^="DndLiveRegion"]')
  const typical = await medianOfFive('pipeline', async (attempt) => {
    const first = page.locator('section[data-stage="new"] li[data-deal-id]').first()
    const id = await first.getAttribute('data-deal-id')
    const card = first.getByRole('group')
    await card.focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(card).toBeFocused()

    const before = (await page.getByTestId('total-expected').textContent())!
    await page.keyboard.press('Space')
    await expect(live).toHaveText(/^Picked up /)
    await arm(page, '[data-testid="total-expected"]', { differsFrom: before })
    await page.keyboard.press('ArrowRight')
    await expect(live).toHaveText(/ is over Qualified, /)
    const saved = page.waitForResponse('**/api/deals/*/move')
    await page.keyboard.press('Space')
    expect((await saved).ok()).toBe(true)
    await expect(page.locator(`section[data-stage="qualified"] li[data-deal-id="${id}"]`)).toBeVisible()
    await expect(page.getByTestId('total-expected')).not.toHaveText(before)
    return elapsed(page, `pipeline: totals after keyboard move ${attempt}`)
  })
  expect(typical).toBeLessThan(LIMIT_MS)
})

interface BoardData {
  columns: Array<{ stage: string; cards: Array<{ id: number }> }>
}

async function columnIds(page: Page, stage: string): Promise<number[]> {
  const board = await getJson<BoardData>(page.request, '/pipeline')
  return board.columns.find((c) => c.stage === stage)!.cards.map((c) => c.id)
}

test('in a long column every card can be reached, moved with the keyboard and dropped on with the mouse', async ({
  page,
}) => {
  const newIds = await columnIds(page, 'new')
  await page.goto('/pipeline')
  const column = (stage: string) => page.locator(`section[data-stage="${stage}"]`)
  const cardIn = (stage: string, id: number) => column(stage).locator(`li[data-deal-id="${id}"]`)
  await expect(cardIn('new', newIds[0])).toBeVisible()
  // Only the part in view is drawn.
  expect(await column('new').locator('li[data-deal-id]').count()).toBeLessThan(40)
  expect(newIds.length).toBeGreaterThan(100)

  // Scrolling to the bottom draws the last card.
  // The box around each column's list is what scrolls.
  const newList = column('new').getByRole('list')
  await newList.evaluate((el) => el.parentElement!.scrollTo(0, el.scrollHeight))
  await expect(cardIn('new', newIds.at(-1)!)).toBeVisible()
  await newList.evaluate((el) => el.parentElement!.scrollTo(0, 0))

  // Tab carries on past the cards first drawn. Each card has three stops:
  // the card, its link and its actions button.
  await cardIn('new', newIds[0]).getByRole('group').focus()
  for (let i = 0; i < 3 * 30; i++) await page.keyboard.press('Tab')
  await expect(cardIn('new', newIds[30]).getByRole('group')).toBeFocused()

  // Space, Down twelve times, Space: the card moves to position 13. Tabbing
  // scrolled the column, so back to the top first.
  await newList.evaluate((el) => el.parentElement!.scrollTo(0, 0))
  await cardIn('new', newIds[0]).getByRole('group').focus()
  await page.keyboard.press('Space')
  const live = page.locator('[id^="DndLiveRegion"]')
  await expect(live).toHaveText(/^Picked up /)
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('ArrowDown')
    await expect(live).toHaveText(new RegExp(`is over New, position ${i + 2} of ${newIds.length}\\.$`))
  }
  const saved = page.waitForResponse('**/api/deals/*/move')
  await page.keyboard.press('Space')
  expect((await saved).ok()).toBe(true)
  await expect(live).toHaveText(new RegExp(`moved to New, position 13 of ${newIds.length}$`))
  expect((await columnIds(page, 'new')).indexOf(newIds[0])).toBe(12)

  // Halfway down Qualified, a card dragged from New drops beside the card
  // it's let go on.
  const qualifiedList = column('qualified').getByRole('list')
  await qualifiedList.evaluate((el) => el.parentElement!.scrollTo(0, el.scrollHeight / 2))
  const targetId = await qualifiedList.evaluate(async (list) => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    const box = list.parentElement!.getBoundingClientRect()
    const middle = box.top + box.height / 2
    const hit = [...list.querySelectorAll('li[data-deal-id]')].find((li) => {
      const r = li.getBoundingClientRect()
      return r.top <= middle && r.bottom >= middle
    })
    return Number(hit?.getAttribute('data-deal-id'))
  })
  expect((await columnIds(page, 'qualified')).indexOf(targetId)).toBeGreaterThan(50)
  const draggedId = (await columnIds(page, 'new'))[0]
  await newList.evaluate((el) => el.parentElement!.scrollTo(0, 0))
  await expect(cardIn('new', draggedId)).toBeVisible()
  const from = (await cardIn('new', draggedId).boundingBox())!
  const to = (await cardIn('qualified', targetId).boundingBox())!
  const dropped = page.waitForResponse('**/api/deals/*/move')
  await page.mouse.move(from.x + from.width / 2, from.y + 16)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2, from.y + 30, { steps: 4 })
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 20 })
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2 + 2, { steps: 2 })
  await page.mouse.up()
  expect((await dropped).ok()).toBe(true)
  const qualified = await columnIds(page, 'qualified')
  expect(Math.abs(qualified.indexOf(draggedId) - qualified.indexOf(targetId))).toBe(1)
  await expect(cardIn('qualified', draggedId)).toBeVisible()

  // Move to top from the actions menu of a card far down: the column scrolls
  // back up and focus returns to the card's actions button.
  const deepId = await qualifiedList.evaluate((list) => {
    const box = list.parentElement!.getBoundingClientRect()
    const hit = [...list.querySelectorAll('li[data-deal-id]')].find((li) => li.getBoundingClientRect().top >= box.top)
    return Number(hit?.getAttribute('data-deal-id'))
  })
  expect((await columnIds(page, 'qualified')).indexOf(deepId)).toBeGreaterThan(50)
  const actions = page.locator(`[data-actions-for="${deepId}"]`)
  await actions.focus()
  await page.keyboard.press('Enter')
  const toTop = page.waitForResponse('**/api/deals/*/move')
  await page.getByRole('menuitem', { name: 'Move to top' }).click()
  expect((await toTop).ok()).toBe(true)
  await expect(actions).toBeFocused()
  expect((await columnIds(page, 'qualified'))[0]).toBe(deepId)
})
