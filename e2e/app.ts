import { test as base, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";

import { REPO_ROOT, TEST_ENV } from "./settings";

const DATABASE = TEST_ENV.ACCOUNTABLE_DB;
if (DATABASE.startsWith(path.join(REPO_ROOT, "data"))) {
  throw new Error("The tests replace everything in their database, so it can't be in data/.");
}

function runPython(...parts: string[]) {
  execFileSync("uv", ["run", "python", "-m", ...parts], {
    cwd: REPO_ROOT,
    env: { ...process.env, ...TEST_ENV },
  });
}

/** Runs the real command, on the tests' database. */
export const runCommand = (command: "seed" | "clear") => runPython("backend.commands", command);

/** 500 organizations, contacts and deals, and 3,000 activities */
export const fillWithLargeData = () => runPython("backend.tests.large_data");

/** Every seed saves a copy of the data before it. The tests don't need the last one's. */
function startWithSampleData() {
  rmSync(path.join(path.dirname(DATABASE), "backups"), { recursive: true, force: true });
  runCommand("seed");
}

/** Keeps a list of the page's console errors, and of its requests that leave this computer. */
function watchForProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(String(error)));
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith("http") && url.hostname !== "localhost") {
      problems.push(`A request left this computer: ${url}`);
    }
  });
  return problems;
}

type Fixtures = {
  /** Errors a test causes on purpose. Anything else in the console fails the test. */
  expectedErrors: RegExp[];
  everyTest: void;
};

/**
 * Every test starts with fresh sample data. It fails on a console error, or on a request that
 * leaves this computer.
 */
export const test = base.extend<Fixtures>({
  expectedErrors: [[], { option: true }],

  // Automatic, because that puts it before a file's beforeEach, and some of those replace the data.
  everyTest: [
    async ({ page, expectedErrors }, use) => {
      startWithSampleData();
      const problems = watchForProblems(page);
      await use();
      const unexpected = problems.filter((text) => !expectedErrors.some((e) => e.test(text)));
      expect(unexpected, "errors in the browser's console").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** The browser logs every answer that isn't a success, and these tests ask for one on purpose. */
export const FAILED_REQUEST = /Failed to load resource/;

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const heading = (page: Page) => page.getByRole("heading", { level: 1 });

export type Mode = "light" | "dark";
export const MODES: Mode[] = ["light", "dark"];

/** The button that switches to a mode */
export const switchTo = (page: Page, mode: Mode) => button(page, `Switch to ${mode} mode`);

/** Opens the dashboard in a mode, which then stays for the rest of the test. */
export async function openIn(page: Page, mode: Mode) {
  await page.goto("/");
  if (mode === "dark") await switchTo(page, "dark").click();
}

/** The table's row for a record */
export const row = (page: Page, name: string) =>
  page.getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) });

/** The names in the first column, in order */
export const names = (page: Page) => page.locator("tbody tr td:first-child");

export const message = (page: Page, text: string | RegExp) =>
  page.getByRole("region", { name: /Notifications/ }).getByText(text);

/** Chooses from one of a form's lists */
export async function choose(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option }).first().click();
}
