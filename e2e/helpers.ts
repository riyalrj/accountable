import type { APIRequestContext, Locator, Page } from '@playwright/test'

type Ref = { id: number; name: string }
type Contact = Ref & { status: string; organization: Ref | null }
type Deal = Ref & {
  stage: string
  value: number
  probability: number
  contact: Ref | null
  organization: Ref
  late: boolean
  close_date: string
}

export async function getJson<T>(
  api: APIRequestContext,
  path: string,
  params: Record<string, string | number | boolean> = {},
): Promise<T> {
  const response = await api.get(path, { params })
  if (!response.ok()) throw new Error(`${path} answered ${response.status()}`)
  return response.json() as Promise<T>
}

export async function allContacts(api: APIRequestContext): Promise<Contact[]> {
  return (await getJson<{ items: Contact[] }>(api, '/api/contacts', { page_size: 100 })).items
}

export async function allDeals(
  api: APIRequestContext,
  params: Record<string, string | number | boolean> = {},
): Promise<Deal[]> {
  return (await getJson<{ items: Deal[] }>(api, '/api/deals', { page_size: 100, ...params })).items
}

/** A contact who is the main contact on at least `deals` deals and has at least `activities` of their own. */
export async function busyContact(api: APIRequestContext, deals = 2, activities = 0) {
  const everyone = await allContacts(api)
  for (const contact of everyone) {
    const theirDeals = await allDeals(api, { contact_id: contact.id })
    if (theirDeals.length < deals) continue
    const preview = await getJson<{ activities: number }>(api, `/api/contacts/${contact.id}/delete-preview`)
    if (preview.activities < activities) continue
    return { contact, deals: theirDeals, activities: preview.activities }
  }
  throw new Error('No contact in the sample data fits')
}

/** Picks an option from a Radix select. */
export async function choose(scope: Page | Locator, page: Page, label: string | RegExp, option: string) {
  await scope.getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

/** Types into a search-as-you-type field and picks the match. */
export async function pick(scope: Locator, label: string | RegExp, text: string, option: string) {
  const input = scope.getByRole('combobox', { name: label })
  await input.click()
  await input.fill(text)
  await scope.getByRole('option', { name: option, exact: true }).click()
}

export async function today(api: APIRequestContext): Promise<string> {
  return (await getJson<{ today: string }>(api, '/api/meta')).today
}

/** Nov 29, 2026 */
export function longDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${months[month - 1]} ${day}, ${year}`
}

/** Drags with the mouse: picks up past dnd-kit's 5 px threshold, then moves in small steps. */
export async function drag(page: Page, source: Locator, to: { x: number; y: number }) {
  const box = (await source.boundingBox())!
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 12, start.y + 4, { steps: 4 })
  await page.mouse.move(to.x, to.y, { steps: 25 })
  await page.waitForTimeout(150)
  await page.mouse.up()
}

/** A point in the upper part of an element, so a dragged card lands just above it. */
export async function upperPart(target: Locator) {
  const box = (await target.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height * 0.2 }
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

export const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`
