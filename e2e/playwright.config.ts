import { defineConfig } from "@playwright/test";

import {
  BROWSER_ZONE,
  FRONTEND_PORT,
  PRETEND_ENV,
  PRETEND_PORT,
  REPO_ROOT,
  TEST_ENV,
} from "./settings";

const address = `http://localhost:${FRONTEND_PORT}`;

export default defineConfig({
  testDir: ".",
  // One test at a time, because they share the app and its database.
  workers: 1,
  timeout: 60_000,
  reporter: "list",
  use: {
    baseURL: address,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    timezoneId: BROWSER_ZONE,
    // Every test starts signed in as Alex Rivera: what choosing him on the sign-in screen leaves
    storageState: {
      cookies: [],
      origins: [
        {
          origin: address,
          localStorage: [{ name: "accountable-teammate", value: "made-up-alex" }],
        },
      ],
    },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "npm run dev",
      cwd: REPO_ROOT,
      env: TEST_ENV,
      // Answers once both halves are ready, because Vite passes it on to the backend.
      url: `${address}/app-settings`,
      timeout: 120_000,
    },
    {
      // The built app, which only the shared app hands out
      command: "npm run build && uv run python -m backend.tests.pretend_supabase",
      cwd: REPO_ROOT,
      env: PRETEND_ENV,
      url: `http://127.0.0.1:${PRETEND_PORT}/app-settings`,
      timeout: 180_000,
    },
  ],
});
