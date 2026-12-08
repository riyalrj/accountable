import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { makeActivity, makeContact, makeDeal, makeOrganization, todayIso, unique } from './helpers'

// SC5, R-ACT-2, R-PAGE-2 to R-PAGE-4, R-DASH-5, R-DASH-6.

function goTo(page: Page, section: string) {
  return page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: section }).click()
}

function dashboardFollowUps(page: Page) {
  return page.getByRole('region', { name: 'Follow-ups' })
}

function isoIn(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

async function logActivity(
  page: Page,
  description: string,
  followUp?: string,
  type: 'Call' | 'Email' | 'Note' = 'Call',
) {
  const form = page.getByRole('form', { name: 'Log activity' })
  // The radio is hidden behind its label, so click the label as a person would.
  await form.getByText(type, { exact: true }).click()
  await expect(form.getByLabel(type, { exact: true })).toBeChecked()
  await form.getByLabel('Description').fill(description)
  if (followUp) await form.getByLabel('Follow-up date').fill(followUp)
  await form.getByRole('button', { name: 'Log activity' }).click()
  await expect(page.getByText('Activity logged.')).toBeVisible()
  await expect(form.getByLabel('Description')).toHaveValue('')
}

function entries(page: Page) {
  return page.getByRole('list', { name: 'Timeline entries' }).getByRole('listitem')
}

test('a call logged on a contact goes to the top of their timeline', async ({ page }) => {
  const contact = await makeContact(page.request)
  const followUp = isoIn(3)
  const description = unique('Called about pricing')
  await page.goto(`/contacts/${contact.id}`)
  await logActivity(page, description, followUp)

  const first = entries(page).first()
  await expect(first).toContainText('Call')
  await expect(first).toContainText(description)
  await expect(first).toContainText(`Follow up by ${shortDate(followUp)}`)

  // It shows on the dashboard, due in the next 7 days.
  await goTo(page, 'Dashboard')
  const week = page.getByTestId('follow-ups-week')
  const item = week.getByRole('listitem').filter({ hasText: description })
  await expect(item).toContainText(contact.name)
  await expect(item).toContainText(shortDate(followUp).replace(/, \d{4}$/, ''))

  // Marking it done from the timeline takes it off the dashboard.
  await page.goBack()
  await first.getByRole('button', { name: /^Mark done/ }).click()
  await expect(page.getByText('Follow-up marked done.')).toBeVisible()
  await expect(first).toContainText('Done')
  await expect(first.getByRole('button', { name: /^Mark done/ })).toHaveCount(0)
  await goTo(page, 'Dashboard')
  await expect(page.getByTestId('recent')).toBeVisible()
  await expect(dashboardFollowUps(page).getByText(description)).toHaveCount(0)
})

test('a follow-up marked done on the dashboard shows Done on the timeline', async ({ page }) => {
  const contact = await makeContact(page.request)
  const description = unique('Book the demo')
  await makeActivity(page.request, { contact_id: contact.id, description, follow_up_date: todayIso() })

  await page.goto('/')
  const today = page.getByTestId('follow-ups-today')
  const item = today.getByRole('listitem').filter({ hasText: description })
  await expect(item).toContainText('Today')
  await item.getByRole('button', { name: `Mark done: ${description}` }).click()
  await expect(page.getByText('Follow-up marked done.')).toBeVisible()
  await expect(dashboardFollowUps(page).getByText(description)).toHaveCount(0)
  // The sample data has more follow-ups, so focus moves on to the next one.
  await expect(page.locator(':focus')).toHaveAttribute('data-follow-up', /^\d+$/)

  await page.goto(`/contacts/${contact.id}`)
  const entry = entries(page).filter({ hasText: description })
  await expect(entry).toContainText('Done')
  await expect(entry.getByRole('button', { name: /^Mark done/ })).toHaveCount(0)
})

test("an activity on a deal shows on the main contact's timeline with its deal", async ({ page }) => {
  const org = await makeOrganization(page.request)
  const contact = await makeContact(page.request, { organization_id: org.id })
  const deal = await makeDeal(page.request, { organization_id: org.id, contact_id: contact.id })
  const description = unique('Sent the proposal')

  await page.goto(`/deals/${deal.id}`)
  await logActivity(page, description, undefined, 'Email')
  await expect(entries(page).first()).toContainText(description)

  await page.goto(`/contacts/${contact.id}`)
  const entry = entries(page).filter({ hasText: description })
  await expect(entry).toContainText(`On deal: ${deal.name}`)
  await entry.getByRole('link', { name: deal.name }).click()
  await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible()
})

test("a stage change shows on the deal's timeline", async ({ page }) => {
  const deal = await makeDeal(page.request)
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit deal' })
  await expect(dialog.getByLabel('Name')).toHaveValue(deal.name)
  await dialog.getByLabel('Stage').selectOption('proposal')
  await expect(dialog.getByLabel('Probability of close (%)')).toHaveValue('50')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect(entries(page).first()).toContainText('Moved from New to Proposal')
  await expect(page.getByRole('definition').filter({ hasText: '50%' })).toBeVisible()

  // It's the newest entry in the dashboard's recent activity, and links back.
  await goTo(page, 'Dashboard')
  const newest = page.getByTestId('recent').getByRole('listitem').first()
  await expect(newest).toContainText(`${deal.name} moved from New to Proposal`)
  await expect(newest).toContainText(/Today, \d{1,2}:\d{2} [AP]M$/)
  await newest.getByRole('link', { name: deal.name }).click()
  await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible()
})

test('an activity can be edited and deleted', async ({ page }) => {
  const contact = await makeContact(page.request)
  const description = unique('First note')
  await page.goto(`/contacts/${contact.id}`)
  await logActivity(page, description, undefined, 'Note')

  const entry = entries(page).filter({ hasText: description })
  await entry.getByRole('button', { name: /^Edit activity/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit activity' })
  await expect(dialog.getByLabel('Description')).toHaveValue(description)
  await dialog.getByLabel('Description').fill(`${description} changed`)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect(entries(page).first()).toContainText(`${description} changed`)

  await entries(page)
    .first()
    .getByRole('button', { name: /^Delete activity/ })
    .click()
  const confirm = page.getByRole('alertdialog', { name: 'Delete this activity?' })
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await confirm.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Activity deleted.')).toBeVisible()
  await expect(page.getByText(`${description} changed`)).toHaveCount(0)
  await expect(page.getByText('Nothing has happened yet.')).toBeVisible()
})
