import { defineConfig } from "@playwright/test";

import { FRONTEND_PORT, REPO_ROOT, TEST_ENV } from "./settings";

const address = `http://localhost:${FRONTEND_PORT}`;

export default defineConfig({
  testDir: ".",
  // One test at a time, because they share the app and its database.
  workers: 1,
  timeout: 60_000,
  // GitHub keeps the report when a run fails. See .github/workflows/ci.yml
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: address,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run dev",
    cwd: REPO_ROOT,
    env: TEST_ENV,
    // Answers once both halves are ready, because Vite passes it on to the backend.
    url: `${address}/api/stages`,
    timeout: 120_000,
  },
});
