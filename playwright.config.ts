import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig } from '@playwright/test'
import { E2E, PERF } from './e2e/ports'

// The tests run their own servers on their own ports and databases, so a
// running copy of the app and the user's data are never touched (R-RUN-7).
// Only the servers for the chosen projects start.
function chosenProjects(): Set<string> {
  const chosen = new Set<string>()
  const args = process.argv
  args.forEach((arg, i) => {
    if (arg === '--project' && args[i + 1]) chosen.add(args[i + 1])
    else if (arg.startsWith('--project=')) chosen.add(arg.slice('--project='.length))
  })
  return chosen
}
const chosen = chosenProjects()
const runsE2E = chosen.size === 0 || chosen.has('e2e') || chosen.has('reset')
const runsPerf = chosen.size === 0 || chosen.has('perf')

function servers(ports: typeof E2E, large: boolean) {
  const env = {
    ACCOUNTABLE_DB: ports.db,
    ACCOUNTABLE_API_PORT: String(ports.api),
    ACCOUNTABLE_WEB_PORT: String(ports.web),
  }
  return [
    {
      command: `node scripts/test-server.mjs api${large ? ' --large' : ''}`,
      url: `http://127.0.0.1:${ports.api}/api/health`,
      env,
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: 'ignore' as const,
      stderr: 'pipe' as const,
    },
    {
      command: 'node scripts/test-server.mjs web',
      url: `http://127.0.0.1:${ports.web}`,
      env,
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: 'ignore' as const,
      stderr: 'pipe' as const,
    },
  ]
}

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  // A test.only left in by mistake fails the run instead of quietly
  // skipping every other test.
  forbidOnly: true,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  // In CI, also an HTML report, which the workflow uploads when the run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  outputDir: join(tmpdir(), 'accountable-test-results'),
  use: {
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'e2e',
      testIgnore: ['perf/**', 'reset.spec.ts'],
      use: { baseURL: `http://127.0.0.1:${E2E.web}` },
    },
    {
      name: 'reset',
      testMatch: 'reset.spec.ts',
      dependencies: ['e2e'],
      use: { baseURL: `http://127.0.0.1:${E2E.web}` },
    },
    {
      name: 'perf',
      testMatch: 'perf/**/*.spec.ts',
      timeout: 120_000,
      // No trace: its DOM snapshots run on the page's main thread and would
      // add to the times being measured.
      use: { baseURL: `http://127.0.0.1:${PERF.web}`, trace: 'off' },
    },
  ],
  webServer: [...(runsE2E ? servers(E2E, false) : []), ...(runsPerf ? servers(PERF, true) : [])],
})
