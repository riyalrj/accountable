import { expect, test } from './fixtures'

// SC1, R-RUN-2: the app opens on a filled dashboard, works offline and every
// section has data.

test.describe('start', () => {
  test('the app opens with the brand fonts and nothing from the internet', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('navigation', { name: 'Sections' })).toBeVisible()
    for (const section of ['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline']) {
      await expect(page.getByRole('link', { name: section, exact: true })).toBeVisible()
    }
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready
      const families = ['Instrument Sans Variable', 'Instrument Serif', 'JetBrains Mono Variable']
      const result: Record<string, boolean> = {}
      for (const family of families) {
        const faces = await document.fonts.load(`16px "${family}"`)
        result[family] =
          faces.length > 0 &&
          faces.every((face) => face.status === 'loaded') &&
          document.fonts.check(`16px "${family}"`)
      }
      return result
    })
    expect(loaded).toEqual({
      'Instrument Sans Variable': true,
      'Instrument Serif': true,
      'JetBrains Mono Variable': true,
    })
    // The fixture fails the test if any request left the computer.
  })

  test('the dashboard opens filled in', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { level: 1, name: /^Good (morning|afternoon|evening)$/ })).toBeVisible()
    for (const id of ['figure-open-pipeline', 'figure-expected-revenue', 'figure-won-this-month', 'figure-win-rate']) {
      await expect(page.getByTestId(id)).toHaveText(/^(\$[\d,]+|\d+%)$/)
    }
    for (const panel of [
      'Open pipeline by stage',
      'How far deals get',
      'Revenue won',
      'Deals won',
      'Follow-ups',
      'Recent activity',
    ]) {
      await expect(page.getByRole('region', { name: panel })).toBeVisible()
    }
    await expect(page.getByTestId('stage-table').locator('tbody tr')).toHaveCount(4)
    await expect(page.getByRole('list', { name: 'Value that reached each stage' }).getByText('Won')).toBeVisible()
    await expect(page.locator('.recharts-area-curve')).toBeVisible()
    await expect(page.locator('.recharts-bar-rectangle').first()).toBeVisible()
    await expect(
      page
        .getByRole('region', { name: 'Follow-ups' })
        .getByRole('button', { name: /^Mark done/ })
        .first(),
    ).toBeVisible()
    await expect(page.getByTestId('recent').getByRole('listitem')).toHaveCount(10)
  })

  test('each table has rows and every pipeline column has cards', async ({ page }) => {
    for (const [path, title] of [
      ['/organizations', 'Organizations'],
      ['/contacts', 'Contacts'],
      ['/deals', 'Deals'],
    ]) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
      await expect(page.locator('tbody tr').first()).toBeVisible()
      expect(await page.locator('tbody tr').count()).toBeGreaterThan(5)
    }

    await page.goto('/pipeline')
    for (const stage of ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']) {
      await expect(page.locator(`section[data-stage="${stage}"] li[data-deal-id]`).first()).toBeVisible()
    }
  })
})
