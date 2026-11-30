import { expect, reseed, test } from './fixtures'
import type { Page } from '@playwright/test'

test.describe.configure({ mode: 'serial' })
test.beforeAll(() => reseed())

type Board = { columns: { stage: string; deals: { id: number; name: string }[] }[] }

async function board(page: Page): Promise<Board> {
  const response = await page.request.get('http://127.0.0.1:8100/api/pipeline')
  return response.json()
}

const column = (page: Page, name: string) => page.getByRole('list', { name: `${name} deals` })
const liveRegion = (page: Page) => page.locator('[id^="DndLiveRegion"]')

async function namesIn(page: Page, name: string): Promise<string[]> {
  return column(page, name)
    .getByRole('button')
    .evaluateAll((cards) => cards.map((c) => c.firstElementChild!.textContent!))
}

test.describe('pipeline', () => {
  test('a card moves to the next stage at place 2 from the keyboard, and stays there', async ({ page }) => {
    const before = await board(page)
    const qualified = before.columns.find((c) => c.stage === 'qualified')!
    const proposal = before.columns.find((c) => c.stage === 'proposal')!
    const deal = qualified.deals[0]
    const total = proposal.deals.length + 1

    await page.goto('/pipeline')
    // Tab from the column's Add deal button reaches its first card.
    await page.getByRole('button', { name: 'Add deal in Qualified' }).focus()
    await page.keyboard.press('Tab')
    const card = column(page, 'Qualified').getByRole('button').first()
    await expect(card).toBeFocused()
    await expect(card).toHaveAccessibleName(new RegExp(`^${deal.name}\\s`))

    await page.keyboard.press('Space')
    await expect(liveRegion(page)).toHaveText(`Picked up ${deal.name}`)
    await page.keyboard.press('ArrowRight')
    await expect(liveRegion(page)).toHaveText(`Moved to Proposal, place 1 of ${total}`)
    await page.keyboard.press('ArrowDown')
    await expect(liveRegion(page)).toHaveText(`Moved to Proposal, place 2 of ${total}`)
    const saved = page.waitForResponse((r) => r.url().includes(`/api/deals/${deal.id}/move`))
    await page.keyboard.press('Space')
    await expect(liveRegion(page)).toHaveText(`Dropped in Proposal, place 2 of ${total}`)
    expect((await saved).status()).toBe(200)

    await expect
      .poll(() => namesIn(page, 'Proposal'))
      .toEqual([proposal.deals[0].name, deal.name, ...proposal.deals.slice(1).map((d) => d.name)])
    await page.reload()
    await expect
      .poll(() => namesIn(page, 'Proposal'))
      .toEqual([proposal.deals[0].name, deal.name, ...proposal.deals.slice(1).map((d) => d.name)])
    const after = await board(page)
    expect(after.columns.find((c) => c.stage === 'proposal')!.deals[1].id).toBe(deal.id)
  })

  test('Esc during a keyboard move puts the card back with no call to the server', async ({ page }) => {
    const before = await board(page)
    const names = before.columns.find((c) => c.stage === 'new')!.deals.map((d) => d.name)
    const moves: string[] = []
    page.on('request', (request) => {
      if (/\/api\/deals\/\d+\/move/.test(request.url())) moves.push(request.url())
    })
    await page.goto('/pipeline')
    const card = column(page, 'New').getByRole('button').first()
    await card.focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Escape')
    await expect(liveRegion(page)).toHaveText('Move cancelled')
    await expect.poll(() => namesIn(page, 'New')).toEqual(names)
    await page.waitForTimeout(300)
    expect(moves).toEqual([])
  })

  test('Enter on a card opens the deal', async ({ page }) => {
    const before = await board(page)
    const deal = before.columns.find((c) => c.stage === 'negotiation')!.deals[0]
    await page.goto('/pipeline')
    await column(page, 'Negotiation').getByRole('button').first().focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`))
    await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible()
  })
})

test('the first Tab reaches Skip to content, and Enter moves focus to the main content', async ({ page }) => {
  await page.goto('/organizations')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'New organization' })).toBeFocused()
})

test('a contact can be added from the keyboard alone', async ({ page }) => {
  await page.goto('/contacts')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'New contact' })).toBeFocused()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'New contact' })
  await expect(dialog.getByLabel('Name')).toBeFocused()
  await page.keyboard.type('Kit Keyboard')
  await page.keyboard.press('Tab')
  await expect(dialog.getByLabel(/Email/)).toBeFocused()
  await page.keyboard.type('kit.keyboard@example.com')
  await page.keyboard.press('Tab')
  await page.keyboard.type('(555) 555-0199')
  await page.keyboard.press('Tab')
  await page.keyboard.type('Buyer')
  await page.keyboard.press('Control+Enter')
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Contact saved').first()).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('Kit Keyboard')
  await expect(page.getByRole('table', { name: 'Contacts' }).getByRole('link', { name: 'Kit Keyboard' })).toBeVisible()
})

test('a dialog keeps focus inside while Tab cycles, and Esc returns focus to the button that opened it', async ({
  page,
}) => {
  await page.goto('/deals')
  const opener = page.getByRole('button', { name: 'New deal' })
  await opener.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'New deal' })
  await expect(dialog.getByLabel('Name')).toBeFocused()
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('Shift+Tab')
  expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
})

test('a delete can be confirmed from the keyboard, with Cancel focused first', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('Kit Keyboard')
  const remove = page.getByRole('table', { name: 'Contacts' }).getByRole('button', { name: 'Delete Kit Keyboard' })
  await remove.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('alertdialog', { name: 'Delete contact' })
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await expect(dialog.getByRole('button', { name: 'Delete' })).toBeEnabled()
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Delete' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(page.getByText("No contacts match 'Kit Keyboard'.")).toBeVisible()
})
