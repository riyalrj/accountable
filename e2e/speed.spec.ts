import { BUILD_URL, expect, reseed, test } from './fixtures'
import type { Page } from '@playwright/test'

// With the speed test data from concern 7. The sample data comes back afterwards.
// Timed on the production build, served as npm run dev serves it. The other end-to-end tests use
// the dev server, where React's development warnings show up as console errors.
test.describe.configure({ mode: 'serial' })
test.beforeAll(() => reseed({ speedTestData: true }))
test.afterAll(() => reseed())

const LIMIT_MS = 1000
const RUNS = 5

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

/**
 * Clicks a link inside the page and times, in the page itself, how long until `ready` is on
 * screen: the moment it appears, plus the next frame. Playwright's own work isn't counted.
 */
async function timeOpening(page: Page, trigger: string, ready: string): Promise<number> {
  return page.evaluate(
    ({ trigger, ready }) =>
      new Promise<number>((resolve, reject) => {
        const link = document.querySelector<HTMLElement>(trigger)
        if (!link) return reject(new Error(`No ${trigger}`))
        const start = performance.now()
        const done = () => requestAnimationFrame(() => resolve(performance.now() - start))
        const observer = new MutationObserver(() => {
          if (document.querySelector(ready)) {
            observer.disconnect()
            done()
          }
        })
        observer.observe(document.body, { childList: true, subtree: true })
        setTimeout(() => reject(new Error(`${ready} never showed`)), 10_000)
        link.click()
      }),
    { trigger, ready },
  )
}

type Check = { name: string; from: string; trigger: string; ready: string }

const CHECKS: Check[] = [
  { name: 'dashboard', from: '/contacts', trigger: 'nav a[href="/"]', ready: 'section[aria-label="Sales this month"]' },
  {
    name: 'organizations',
    from: '/',
    trigger: 'nav a[href="/organizations"]',
    ready: '[data-table="Organizations"] tbody tr a',
  },
  { name: 'contacts', from: '/', trigger: 'nav a[href="/contacts"]', ready: '[data-table="Contacts"] tbody tr a' },
  { name: 'deals', from: '/', trigger: 'nav a[href="/deals"]', ready: '[data-table="Deals"] tbody tr a' },
  { name: 'pipeline', from: '/', trigger: 'nav a[href="/pipeline"]', ready: '[data-deal-id]' },
  {
    name: 'organization page',
    from: '/organizations',
    trigger: '[data-table="Organizations"] tbody tr a[href^="/organizations/"]',
    ready: '[data-table^="Deals with"] tbody tr a, [data-table^="Deals with"] + p',
  },
  {
    name: 'contact page',
    from: '/contacts',
    trigger: '[data-table="Contacts"] tbody tr a[href^="/contacts/"]',
    ready: 'ol[aria-label="Timeline entries"] li, section[aria-labelledby] p',
  },
  {
    name: 'deal page',
    from: '/deals',
    trigger: '[data-table="Deals"] tbody tr a[href^="/deals/"]',
    ready: 'ol[aria-label="Timeline entries"] li',
  },
]

test('each page shows its data within a second of opening it', async ({ page }) => {
  test.setTimeout(240_000)
  const results: Record<string, number> = {}
  for (const check of CHECKS) {
    const timings: number[] = []
    for (let run = 0; run <= RUNS; run++) {
      await page.goto(BUILD_URL + check.from)
      await page.waitForLoadState('networkidle')
      const ms = await timeOpening(page, check.trigger, check.ready)
      if (run > 0) timings.push(ms)
    }
    results[check.name] = Math.round(median(timings))
  }
  console.log('Median time from click to data on screen (ms):', results)
  const slow = Object.fromEntries(Object.entries(results).filter(([, ms]) => ms >= LIMIT_MS))
  expect(slow).toEqual({})
})

test('a search updates its table within a second of the pause ending', async ({ page }) => {
  await page.goto(BUILD_URL + '/deals')
  await page.waitForSelector('[data-table="Deals"] tbody tr a')
  const timings: number[] = []
  for (const term of ['ab', 'ing', 'ware', 'sol', 'net', 'ion']) {
    const ms = await page.evaluate(
      (term) =>
        new Promise<number>((resolve, reject) => {
          const box = document.querySelector<HTMLInputElement>('input[type="search"]')!
          const before = document.querySelector('[data-table="Deals"] tbody')!.textContent
          let typedAt = 0
          const observer = new MutationObserver(() => {
            const now = document.querySelector('[data-table="Deals"] tbody')?.textContent
            if (typedAt && now !== before && new URLSearchParams(location.search).get('q') === term) {
              observer.disconnect()
              // From the end of the 250 ms pause to the new rows on screen.
              requestAnimationFrame(() => resolve(performance.now() - typedAt - 250))
            }
          })
          observer.observe(document.body, { childList: true, subtree: true, characterData: true })
          setTimeout(() => reject(new Error('The table never changed')), 10_000)
          const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
          setValue.call(box, term)
          typedAt = performance.now()
          box.dispatchEvent(new Event('input', { bubbles: true }))
        }),
      term,
    )
    timings.push(ms)
    await expect(page).toHaveURL(new RegExp(`q=${term}`))
  }
  console.log('Search update times after the pause (ms):', timings.map(Math.round))
  expect(median(timings)).toBeLessThan(LIMIT_MS)
})

declare global {
  interface Window {
    /** When each selector first showed, in ms from the start of the page's navigation. */
    __shownAt?: Record<string, number>
  }
}

const REFRESHES: [string, string][] = [
  ['/', 'section[aria-label="Sales this month"]'],
  ['/deals', '[data-table="Deals"] tbody tr a'],
  ['/pipeline', '[data-deal-id]'],
]

test('a full browser refresh shows its data within a second, as npm run dev serves it', async ({ page }) => {
  test.setTimeout(120_000)
  // Timed in the page from the start of the refresh, so Playwright's own work isn't counted.
  await page.addInitScript(
    (selectors: string[]) => {
      const shownAt: Record<string, number> = {}
      window.__shownAt = shownAt
      new MutationObserver(() => {
        for (const selector of selectors) {
          if (!(selector in shownAt) && document.querySelector(selector)) shownAt[selector] = performance.now()
        }
      }).observe(document, { childList: true, subtree: true })
    },
    REFRESHES.map(([, ready]) => ready),
  )

  const results: Record<string, number> = {}
  for (const [path, ready] of REFRESHES) {
    await page.goto(BUILD_URL + path)
    const timings: number[] = []
    for (let run = 0; run <= RUNS; run++) {
      if (run > 0) await page.reload()
      const shown = await page.waitForFunction((selector) => window.__shownAt?.[selector], ready)
      if (run > 0) timings.push((await shown.jsonValue()) as number)
    }
    results[path] = Math.round(median(timings))
  }
  console.log('Median full refresh, production build (ms):', results)
  const slow = Object.fromEntries(Object.entries(results).filter(([, ms]) => ms >= LIMIT_MS))
  expect(slow).toEqual({})
})
