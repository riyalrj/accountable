import { expect, reseed, test } from './fixtures'
import { allDeals } from './helpers'

test.describe.configure({ mode: 'serial' })
test.beforeAll(() => reseed())

test('every page loads with requests outside 127.0.0.1 blocked, with all three fonts', async ({ page, api }) => {
  // Eight full page loads, each of about a hundred development modules, all routed through
  // Playwright to check where they go, so this test needs more than the usual 30 seconds.
  test.setTimeout(120_000)
  const outside: string[] = []
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.hostname === '127.0.0.1' || url.protocol === 'data:') return route.continue()
    outside.push(url.href)
    return route.abort()
  })

  const [deal] = await allDeals(api, { stage: 'proposal' })
  const pages: [string, RegExp | string][] = [
    ['/', 'Dashboard'],
    ['/organizations', 'Organizations'],
    [`/organizations/${deal.organization.id}`, deal.organization.name],
    ['/contacts', 'Contacts'],
    ['/deals', 'Deals'],
    [`/deals/${deal.id}`, deal.name],
    ['/pipeline', 'Pipeline'],
  ]
  for (const [path, heading] of pages) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
  }

  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Sales this month' })).toBeVisible()
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready
    const families = ['Instrument Sans', 'Instrument Serif', 'JetBrains Mono']
    return Object.fromEntries(
      families.map((family) => [
        family,
        [...document.fonts].some((face) => face.family.replace(/"/g, '') === family && face.status === 'loaded'),
      ]),
    )
  })
  expect(loaded).toEqual({ 'Instrument Sans': true, 'Instrument Serif': true, 'JetBrains Mono': true })
  expect(outside).toEqual([])
})
