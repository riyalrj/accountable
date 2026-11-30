import { execSync } from 'node:child_process'
import { test as base, expect } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'

export const API_URL = 'http://127.0.0.1:8100'
/** The production build, served as npm run dev serves it (BUILD_PORT in playwright.config.ts). */
export const BUILD_URL = 'http://127.0.0.1:5181'
export const E2E_DB = 'tmp/e2e.db'

/** Resets the test database with the real seed command, as a user would. */
export function reseed(options: { speedTestData?: boolean } = {}) {
  const flags = options.speedTestData ? ' --speed-test-data' : ''
  execSync(`uv run python -m accountable.seed --yes${flags}`, {
    env: { ...process.env, ACCOUNTABLE_DB: E2E_DB },
    stdio: 'pipe',
  })
}

type ConsoleWatch = {
  /**
   * Lets a test say which HTTP error statuses it expects, such as the 404 for a deleted record.
   * Chrome logs those as console errors, and every other console error fails the test.
   */
  allowHttpStatus: (...statuses: number[]) => void
}

type Fixtures = {
  consoleWatch: ConsoleWatch
  api: APIRequestContext
}

export const test = base.extend<Fixtures>({
  consoleWatch: [
    async ({ page }, use) => {
      const errors: string[] = []
      const allowed = new Set<number>()
      page.on('console', (message) => {
        if (message.type() !== 'error') return
        const text = message.text()
        const status = /status of (\d{3})/.exec(text)
        if (status && allowed.has(Number(status[1]))) return
        errors.push(text)
      })
      page.on('pageerror', (error) => errors.push(`Uncaught: ${error.message}`))
      await use({ allowHttpStatus: (...statuses) => statuses.forEach((s) => allowed.add(s)) })
      expect(errors, 'Console errors or uncaught page errors').toEqual([])
    },
    { auto: true },
  ],
  api: async ({ playwright }, use) => {
    const context = await playwright.request.newContext({ baseURL: API_URL })
    await use(context)
    await context.dispose()
  },
})

export { expect }
