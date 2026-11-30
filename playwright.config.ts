import { defineConfig } from '@playwright/test'

export const API_PORT = 8100
export const WEB_PORT = 5180
// A production build, served as npm run dev serves it, for the full-refresh speed check.
export const BUILD_PORT = 5181

export default defineConfig({
  testDir: 'e2e',
  // The tests share one database and change it, so they run one at a time, in order.
  workers: 1,
  fullyParallel: false,
  // A test.only left in by mistake would run that test alone and pass, so it fails the run instead.
  forbidOnly: true,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  // On GitHub (CI is set), an HTML report too, which .github/workflows/ci.yml uploads when the run fails.
  reporter: process.env.CI
    ? [['list'], ['html', { outputFolder: 'tmp/playwright-report', open: 'never' }]]
    : [['list']],
  outputDir: 'tmp/test-results',
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chrome', use: { channel: 'chrome' } }],
  webServer: [
    {
      // Every run starts from fresh sample data.
      command: `uv run python -m accountable.seed --yes && uv run uvicorn accountable.main:app --host 127.0.0.1 --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/meta`,
      env: { ACCOUNTABLE_DB: 'tmp/e2e.db' },
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: `npm --workspace frontend run dev -- --port ${WEB_PORT} --bypass-lock`,
      url: `http://127.0.0.1:${WEB_PORT}/`,
      env: { ACCOUNTABLE_API_URL: `http://127.0.0.1:${API_PORT}` },
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      // Built into tmp/, so it never touches the build npm run dev serves from frontend/dist.
      command:
        'npm --workspace frontend exec -- vite build --outDir ../tmp/e2e-dist --emptyOutDir --logLevel error' +
        ` && npm --workspace frontend run preview -- --outDir ../tmp/e2e-dist --port ${BUILD_PORT}`,
      url: `http://127.0.0.1:${BUILD_PORT}/`,
      env: { ACCOUNTABLE_API_URL: `http://127.0.0.1:${API_PORT}` },
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
})
