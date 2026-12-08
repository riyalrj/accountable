import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { getJson, makeActivity, makeContact, makeDeal, makeOrganization, todayIso, unique } from './helpers'

// SC8, R-A11Y-1, R-A11Y-3, R-PIPE-5: everything with the keyboard only, with
// a visible focus outline at every step.

/** The focused element has a visible outline. */
async function expectFocusOutline(page: Page) {
  const outline = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    if (!el || el === document.body) return 'nothing focused'
    const style = getComputedStyle(el)
    return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2
      ? 'visible'
      : `outline ${style.outlineStyle} ${style.outlineWidth}`
  })
  expect(outline).toBe('visible')
}

/** Puts focus on an element the way a keyboard user arrives: Chrome shows
 * the focus outline only once a key has been pressed, so after jumping there
 * this tabs away and back. */
async function keyboardFocus(page: Page, target: Locator) {
  await target.focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(target).toBeFocused()
}

/** Presses a key until the target has focus. */
async function pressUntilFocused(page: Page, key: string, target: Locator, most = 12) {
  for (let i = 0; i < most; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return
    await page.keyboard.press(key)
  }
  await expect(target).toBeFocused()
}

interface BoardColumn {
  stage: string
  cards: Array<{ id: number }>
}

test.describe('pipeline by keyboard', () => {
  test('the actions menu moves a card and focus comes back to it', async ({ page }) => {
    const deal = await makeDeal(page.request, { name: unique('Menu') })
    await page.goto('/pipeline')
    const actions = page.getByRole('button', { name: `Actions for ${deal.name}` })
    await keyboardFocus(page, actions)
    await expectFocusOutline(page)

    await page.keyboard.press('Enter')
    await pressUntilFocused(page, 'ArrowDown', page.getByRole('menuitem', { name: 'Move to Qualified' }))
    await expectFocusOutline(page)
    const saved = page.waitForResponse('**/api/deals/*/move')
    await page.keyboard.press('Enter')
    expect((await saved).ok()).toBe(true)

    await expect(page.locator(`section[data-stage="qualified"] li[data-deal-id="${deal.id}"]`)).toBeVisible()
    await expect(page.getByRole('button', { name: `Actions for ${deal.name}` })).toBeFocused()
    await expectFocusOutline(page)
    await expect(page.getByText(new RegExp(`^${deal.name} moved to Qualified, position 1 of \\d+$`))).toBeAttached()

    // Move down within the column.
    await page.keyboard.press('Enter')
    await pressUntilFocused(page, 'ArrowDown', page.getByRole('menuitem', { name: 'Move down' }))
    const savedDown = page.waitForResponse('**/api/deals/*/move')
    await page.keyboard.press('Enter')
    expect((await savedDown).ok()).toBe(true)
    await expect(page.getByRole('button', { name: `Actions for ${deal.name}` })).toBeFocused()
    await expect(page.getByText(new RegExp(`^${deal.name} moved to Qualified, position 2 of \\d+$`))).toBeAttached()
  })

  test('Space, the arrow keys and Space move a card to the next column', async ({ page }) => {
    const deal = await makeDeal(page.request, { name: unique('Keys'), stage: 'proposal' })
    await page.goto('/pipeline')
    const cardBox = page.getByRole('group', { name: `${deal.name}, $10,000` })
    await keyboardFocus(page, cardBox)
    await expectFocusOutline(page)
    const live = page.locator('[id^="DndLiveRegion"]')

    await page.keyboard.press('Space')
    await expect(live).toHaveText(new RegExp(`^Picked up ${deal.name}\\. It's in Proposal, position 1 of \\d+\\.$`))
    await page.keyboard.press('ArrowRight')
    await expect(live).toHaveText(new RegExp(`^${deal.name} is over Negotiation, position \\d+ of \\d+\\.$`))
    const saved = page.waitForResponse('**/api/deals/*/move')
    await page.keyboard.press('Space')
    await expect(live).toHaveText(new RegExp(`^${deal.name} moved to Negotiation, position \\d+ of \\d+$`))
    expect((await saved).ok()).toBe(true)

    const moved = page.locator(`section[data-stage="negotiation"] li[data-deal-id="${deal.id}"]`)
    await expect(moved).toBeVisible()
    await expect(moved).toContainText('75%')
    await expect(page.getByRole('group', { name: `${deal.name}, $10,000` })).toBeFocused()
    await expectFocusOutline(page)

    // The position announced is where the server put it.
    const [, position, total] = (await live.textContent())!.match(/position (\d+) of (\d+)/)!.map(Number)
    const board = await getJson<{ columns: BoardColumn[] }>(page.request, '/pipeline')
    const negotiation = board.columns.find((c) => c.stage === 'negotiation')!
    expect(negotiation.cards.length).toBe(total)
    expect(negotiation.cards.findIndex((c) => c.id === deal.id)).toBe(position - 1)
  })

  test('Escape puts a lifted card back', async ({ page }) => {
    const deal = await makeDeal(page.request, { name: unique('Cancel'), stage: 'qualified' })
    await page.goto('/pipeline')
    await keyboardFocus(page, page.getByRole('group', { name: `${deal.name}, $10,000` }))
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Escape')
    const live = page.locator('[id^="DndLiveRegion"]')
    await expect(live).toHaveText(`Moving ${deal.name} was cancelled. It's back in Qualified.`)
    await expect(page.locator(`section[data-stage="qualified"] li[data-deal-id="${deal.id}"]`)).toBeVisible()
  })
})

test.describe('the rest by keyboard', () => {
  test('the skip link jumps past the rail, and the rail changes section', async ({ page }) => {
    await page.goto('/organizations')
    await expect(page.locator('tbody tr').first()).toBeVisible()

    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Skip to content' })
    await expect(skip).toBeFocused()
    await expectFocusOutline(page)
    expect((await skip.boundingBox())!.y).toBeGreaterThanOrEqual(0)
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    // The next stop is inside the page, not the rail.
    expect(await page.evaluate(() => !!document.activeElement?.closest('main'))).toBe(true)
    await expectFocusOutline(page)

    const contacts = page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Contacts' })
    await keyboardFocus(page, contacts)
    await expectFocusOutline(page)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/contacts$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Contacts' })).toBeVisible()
    await expect(contacts).toHaveAttribute('aria-current', 'page')
  })

  test('a deal is added through the form and saved with Enter', async ({ page }) => {
    const org = await makeOrganization(page.request, { name: unique('Keyboard Org') })
    const name = unique('Keyboard deal')
    await page.goto('/deals')
    await keyboardFocus(page, page.getByRole('button', { name: 'New deal' }))
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'New deal' })
    await expect(dialog).toBeVisible()

    await pressUntilFocused(page, 'Tab', dialog.getByLabel('Name'))
    await expectFocusOutline(page)
    await page.keyboard.type(name)
    await page.keyboard.press('Tab')
    const orgPicker = dialog.getByRole('button', { name: /^Organization/ })
    await expect(orgPicker).toBeFocused()
    await expectFocusOutline(page)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('combobox', { name: 'Search organizations' })).toBeFocused()
    await page.keyboard.type(org.name)
    await expect(page.getByRole('option', { name: org.name })).toHaveAttribute('data-selected', 'true')
    await page.keyboard.press('Enter')
    await expect(orgPicker).toBeFocused()
    await expect(orgPicker).toContainText(org.name)

    await pressUntilFocused(page, 'Tab', dialog.getByLabel('Value (USD)'))
    await expectFocusOutline(page)
    await page.keyboard.type('25000')
    await page.keyboard.press('Enter')
    await expect(page.getByText('Deal saved.')).toBeVisible()
    await expect(dialog).toBeHidden()

    const deals = await getJson<{ items: Array<{ name: string; value: number; organization: { name: string } }> }>(
      page.request,
      `/deals?q=${encodeURIComponent(name)}`,
    )
    expect(deals.items).toHaveLength(1)
    expect(deals.items[0].value).toBe(25_000)
  })

  test('typing in a picker and pressing Enter at once picks the first match', async ({ page }) => {
    // Enter can come before the search results: until they arrive, the list
    // still shows the last results, with something else highlighted.
    const org = await makeOrganization(page.request, { name: unique('Quick Org') })
    const contact = await makeContact(page.request, { name: unique('Quick Contact'), organization_id: org.id })
    await page.goto('/deals')
    await page.getByRole('button', { name: 'New deal' }).click()
    const dialog = page.getByRole('dialog', { name: 'New deal' })

    const orgPicker = dialog.getByRole('button', { name: /^Organization/ })
    await orgPicker.click()
    await page.keyboard.type(org.name)
    await page.keyboard.press('Enter')
    await expect(orgPicker).toContainText(org.name)

    const contactPicker = dialog.getByRole('button', { name: /^Main contact/ })
    await contactPicker.click()
    await page.keyboard.type(contact.name)
    await page.keyboard.press('Enter')
    await expect(contactPicker).toContainText(contact.name)
    await expect(contactPicker).toBeFocused()
  })

  test('a table is sorted from its heading', async ({ page }) => {
    await page.goto('/organizations')
    await expect(page.locator('tbody tr').first()).toBeVisible()
    const heading = page.getByRole('columnheader', { name: 'Industry' })
    await expect(heading).toHaveAttribute('aria-sort', 'none')
    await keyboardFocus(page, heading.getByRole('button', { name: 'Industry' }))
    await expectFocusOutline(page)
    await page.keyboard.press('Enter')
    await expect(heading).toHaveAttribute('aria-sort', 'ascending')
    await expect(page).toHaveURL(/sort=industry/)
    await page.keyboard.press('Enter')
    await expect(heading).toHaveAttribute('aria-sort', 'descending')
    await expect(heading.getByRole('button', { name: 'Industry' })).toBeFocused()
    await expectFocusOutline(page)
  })

  test('a delete dialog holds focus, then gives it back to the button', async ({ page }) => {
    const org = await makeOrganization(page.request, { name: unique('Keep me') })
    await page.goto(`/organizations/${org.id}`)
    const remove = page.getByRole('button', { name: 'Delete', exact: true })
    await keyboardFocus(page, remove)
    await page.keyboard.press('Enter')

    const confirm = page.getByRole('alertdialog', { name: `Delete ${org.name}?` })
    await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await expectFocusOutline(page)
    // Tabbing goes round inside the dialog and never reaches the page behind.
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => !!document.activeElement?.closest('[role="alertdialog"]'))).toBe(true)
      await expectFocusOutline(page)
    }
    await page.keyboard.press('Escape')
    await expect(confirm).toBeHidden()
    await expect(remove).toBeFocused()
    await expectFocusOutline(page)
    await expect(page.getByRole('heading', { level: 1, name: org.name })).toBeVisible()
  })

  test('a follow-up is marked done from the dashboard', async ({ page }) => {
    const contact = await makeContact(page.request)
    const description = unique('Keyboard follow-up')
    await makeActivity(page.request, { contact_id: contact.id, description, follow_up_date: todayIso() })
    await page.goto('/')
    const done = page.getByRole('button', { name: `Mark done: ${description}` })
    await keyboardFocus(page, done)
    await expectFocusOutline(page)
    await page.keyboard.press('Space')
    await expect(page.getByText('Follow-up marked done.')).toBeVisible()
    await expect(done).toHaveCount(0)
    // Focus moves to the next follow-up, still with its outline.
    await expect(page.locator(':focus')).toHaveAttribute('data-follow-up', /^\d+$/)
    await expectFocusOutline(page)
  })
})
