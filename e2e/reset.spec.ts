import { expect, test } from './fixtures'
import { getJson, makeOrganization, runSeed, unique } from './helpers'
import { E2E } from './ports'

// SC2, R-RUN-5: `npm run seed` puts the sample data back while the app is
// running. It runs last (the `reset` project), since it wipes the records the
// other tests made.

test('npm run seed brings back the sample data while the app runs', async ({ page }) => {
  test.setTimeout(120_000)
  const org = await makeOrganization(page.request, { name: unique('Gone after reset') })
  await page.goto(`/organizations?q=${encodeURIComponent(org.name)}`)
  await expect(page.locator('tbody tr')).toHaveCount(1)

  const output = runSeed(E2E.db)
  const loaded = output.match(
    /Loaded the sample data into .+: (\d+) organizations, (\d+) contacts, (\d+) deals and (\d+) activities\./,
  )
  expect(loaded, output).not.toBeNull()
  const [organizations, contacts, deals] = loaded!.slice(1, 4).map(Number)

  await page.reload()
  await expect(page.getByText(`No organizations match '${org.name}'.`)).toBeVisible()

  // The tables hold exactly the sample data again, and the dashboard is filled.
  const totals = await Promise.all(
    ['organizations', 'contacts', 'deals'].map(
      async (kind) => (await getJson<{ total: number }>(page.request, `/${kind}?size=25`)).total,
    ),
  )
  expect(totals).toEqual([organizations, contacts, deals])
  await page.goto('/')
  await expect(page.getByTestId('recent').getByRole('listitem')).toHaveCount(10)
  await expect(page.getByTestId('figure-open-pipeline')).toHaveText(/^\$[\d,]+$/)
})
