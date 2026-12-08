import { test as base, expect } from '@playwright/test'

export { expect }

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]'])
type Pattern = string | RegExp

/** Every test fails on a console error, a page error or a request that leaves
 * the computer (R-RUN-2). A test that expects an error, such as the 404 for a
 * deleted record, names it with `allow('/api/deals/12')`. */
export const test = base.extend<{ guard: Pattern[]; allow: (pattern: Pattern) => void }>({
  guard: [
    async ({ page, context }, use) => {
      const allowed: Pattern[] = []
      const isAllowed = (text: string) => allowed.some((p) => (typeof p === 'string' ? text.includes(p) : p.test(text)))
      const problems: string[] = []

      page.on('console', (message) => {
        if (message.type() !== 'error') return
        const text = `${message.text()} (${message.location().url})`
        if (!isAllowed(text)) problems.push(`Console error: ${text}`)
      })
      page.on('pageerror', (error) => {
        if (!isAllowed(error.message)) problems.push(`Page error: ${error.message}`)
      })
      await context.route(
        (url) => /^(https?|wss?):$/.test(url.protocol) && !LOCAL_HOSTS.has(url.hostname),
        (route) => {
          problems.push(`Request left the computer: ${route.request().url()}`)
          return route.abort()
        },
      )

      await use(allowed)
      expect(problems, 'console errors, page errors or requests that left the computer').toEqual([])
    },
    { auto: true },
  ],
  allow: async ({ guard }, use) => {
    await use((pattern) => {
      guard.push(pattern)
    })
  },
})
