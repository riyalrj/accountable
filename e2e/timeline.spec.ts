import { expect, reseed, test } from './fixtures'
import { addDays, allDeals, choose, getJson, longDate, today } from './helpers'
import type { APIRequestContext, Page } from '@playwright/test'

test.describe.configure({ mode: 'serial' })
test.beforeAll(() => reseed())

type Item = { kind: string; id: number; description?: string; deal?: { id: number; name: string } | null; at: string }

const entries = (page: Page) => page.getByRole('list', { name: 'Timeline entries' }).getByRole('listitem')

type Deal = Awaited<ReturnType<typeof allDeals>>[number]
// The deal the first test logs a call on, which the later tests follow.
let chosen: Deal | undefined

async function qualifiedDealWithContact(api: APIRequestContext): Promise<Deal> {
  if (!chosen) {
    const deals = await allDeals(api, { stage: 'qualified' })
    chosen = deals.find((d) => d.contact) ?? deals[0]
  }
  return chosen
}

test('a call with a follow-up logged on a deal appears at the top of its timeline', async ({ page, api }) => {
  const deal = await qualifiedDealWithContact(api)
  const day = await today(api)
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Log activity' }).click()
  const dialog = page.getByRole('dialog', { name: 'Log activity' })
  await choose(dialog, page, 'Type', 'Call')
  await dialog.getByLabel('Description').fill('Walked through the pricing with their finance lead')
  await dialog.getByLabel(/Follow-up date/).fill(addDays(day, 3))
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  const first = entries(page).first()
  await expect(first).toContainText('Walked through the pricing with their finance lead')
  await expect(first).toContainText('Call')
  await expect(first).toContainText(`Follow-up ${longDate(addDays(day, 3))}`)
  await expect(first).toContainText('Due in 3 days')
  await expect(first.getByRole('checkbox', { name: /Mark done/ })).not.toBeChecked()
})

test('moving the deal on the pipeline puts a stage-change entry above the call', async ({ page, api }) => {
  const deal = await qualifiedDealWithContact(api)
  await page.goto('/pipeline')
  const card = page.getByRole('button', { name: new RegExp(`^${deal.name}\\s`) })
  await card.focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('[id^="DndLiveRegion"]')).toHaveText(/^Moved to Proposal/)
  const saved = page.waitForResponse((r) => r.url().includes(`/api/deals/${deal.id}/move`))
  await page.keyboard.press('Space')
  await saved

  await page.goto(`/deals/${deal.id}`)
  await expect(entries(page).nth(0)).toContainText('Moved from Qualified to Proposal')
  await expect(entries(page).nth(1)).toContainText('Walked through the pricing with their finance lead')
})

test("a contact's timeline shows their own activities and their deals' history, newest first", async ({
  page,
  api,
}) => {
  const deal = await qualifiedDealWithContact(api)
  const contact = deal.contact!
  await api.post('/api/activities', { data: { contact_id: contact.id, type: 'note', description: 'Their own note' } })

  const timeline = await getJson<{ items: Item[] }>(api, `/api/contacts/${contact.id}/timeline`)
  await page.goto(`/contacts/${contact.id}`)
  const shown = entries(page)
  await expect(shown).toHaveCount(Math.min(timeline.items.length, 50))
  await expect(shown.first()).toContainText('Their own note')

  // The call logged on the deal is labelled with the deal's name, which links to the deal.
  const call = shown.filter({ hasText: 'Walked through the pricing with their finance lead' })
  await expect(call.getByRole('link', { name: deal.name })).toHaveAttribute('href', `/deals/${deal.id}`)
  const stageChange = shown.filter({ hasText: /Created at|Moved from/ }).first()
  await expect(stageChange.getByRole('link', { name: deal.name })).toBeVisible()

  const times = timeline.items.map((i) => i.at)
  expect(times).toEqual([...times].sort().reverse())

  await call.getByRole('link', { name: deal.name }).click()
  await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible()
})

test('an activity can be edited and deleted', async ({ page, api }) => {
  const deal = await qualifiedDealWithContact(api)
  await page.goto(`/deals/${deal.id}`)
  const entry = entries(page).filter({ hasText: 'Walked through the pricing with their finance lead' })
  await entry.getByRole('button', { name: /^Edit call/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit activity' })
  await expect(dialog.getByLabel('Description')).toHaveValue('Walked through the pricing with their finance lead')
  await dialog.getByLabel('Description').fill('Walked through the pricing again')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  const edited = entries(page).filter({ hasText: 'Walked through the pricing again' })
  await expect(edited).toBeVisible()

  await edited.getByRole('button', { name: /^Delete call/ }).click()
  const confirm = page.getByRole('alertdialog', { name: 'Delete activity' })
  await expect(confirm).toContainText(`Delete this call from ${longDate(await today(api))}?`)
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await confirm.getByRole('button', { name: 'Delete' }).click()
  await expect(confirm).toBeHidden()
  await expect(entries(page).filter({ hasText: 'Walked through the pricing again' })).toHaveCount(0)
})

test('a timeline with more than 50 entries shows Show more, which loads the rest', async ({ page, api }) => {
  const [deal] = await allDeals(api, { stage: 'new' })
  for (let i = 0; i < 55; i++) {
    await api.post('/api/activities', {
      data: {
        deal_id: deal.id,
        type: 'note',
        description: `Bulk note ${i}`,
        occurred_at: `2026-01-01T09:${String(i).padStart(2, '0')}`,
      },
    })
  }
  const total =
    (await getJson<{ items: Item[]; has_more: boolean }>(api, `/api/deals/${deal.id}/timeline`, { offset: 50 })).items
      .length + 50
  await page.goto(`/deals/${deal.id}`)
  await expect(entries(page)).toHaveCount(50)
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(entries(page)).toHaveCount(total)
  await expect(page.getByRole('button', { name: 'Show more' })).toBeHidden()
})

test('follow-ups show on the dashboard as Coming up or Overdue, and marking one done removes it for good', async ({
  page,
  api,
}) => {
  const [deal] = await allDeals(api, { stage: 'negotiation' })
  const day = await today(api)
  await api.post('/api/activities', {
    data: {
      deal_id: deal.id,
      type: 'call',
      description: 'Check the signed pages arrived',
      follow_up_date: addDays(day, 3),
    },
  })
  await api.post('/api/activities', {
    data: {
      deal_id: deal.id,
      type: 'email',
      description: 'Chase the purchase order number',
      follow_up_date: addDays(day, -1),
    },
  })

  await page.goto('/')
  const comingUp = page
    .getByRole('region', { name: 'Coming up' })
    .getByRole('listitem')
    .filter({ hasText: 'Check the signed pages arrived' })
  const overdue = page
    .getByRole('region', { name: 'Overdue' })
    .getByRole('listitem')
    .filter({ hasText: 'Chase the purchase order number' })
  await expect(comingUp).toContainText('Due in 3 days')
  await expect(overdue).toContainText('1 day overdue')

  const saved = page.waitForResponse((r) => r.url().includes('/api/activities/') && r.request().method() === 'PATCH')
  await overdue.getByRole('checkbox', { name: 'Mark done: Chase the purchase order number' }).click()
  await expect(overdue).toHaveCount(0)
  expect((await saved).status()).toBe(200)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Coming up' })).toContainText('Check the signed pages arrived')
  await expect(page.getByRole('region', { name: 'Overdue' }).getByText('Chase the purchase order number')).toHaveCount(
    0,
  )
})
