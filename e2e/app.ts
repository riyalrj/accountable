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

/** For a request the test sends itself, as Alex Rivera on the local app */
export const AS_ALEX = { Authorization: "Bearer made-up-alex" };

/** A browser where nobody has signed in */
export const SIGNED_OUT = { cookies: [], origins: [] };

/** The browser logs every answer that isn't a success, and these tests ask for one on purpose. */
export const FAILED_REQUEST = /Failed to load resource/;

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const heading = (page: Page) => page.getByRole("heading", { level: 1 });

export type Mode = "light" | "dark";
export const MODES: Mode[] = ["light", "dark"];

/** The button with the signed-in person's initials, at the end of the top bar */
export const userMenu = (page: Page) => page.getByRole("button", { name: /, menu for / });

export type Theme = Mode | "system";

/** Chooses a theme in the menu, which then closes. */
export async function switchTo(page: Page, theme: Theme) {
  await userMenu(page).click();
  const name = theme[0].toUpperCase() + theme.slice(1);
  await page.getByRole("menuitemradio", { name, exact: true }).click();
  await expect(page.getByRole("menu")).toBeHidden();
}

/** Opens the dashboard in a mode, which then stays for the rest of the test. */
export async function openIn(page: Page, mode: Mode) {
  await page.goto("/");
  if (mode === "dark") await switchTo(page, "dark");
}

/** The table's row for a record */
export const row = (page: Page, name: string) =>
  page.getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) });

/** The names in the first column, in order */
export const names = (page: Page) => page.locator("tbody tr td:first-child");

export const message = (page: Page, text: string | RegExp) =>
  page.getByRole("region", { name: /Notifications/ }).getByText(text);

/** Chooses from one of a form's lists. The exact name, so the top bar's search isn't taken for it. */
export async function choose(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option }).first().click();
}

/** A browser where this teammate was chosen on the local app's sign-in screen */
export const signedInAs = (userId: string, baseURL: string) => ({
  cookies: [],
  origins: [{ origin: baseURL, localStorage: [{ name: "accountable-teammate", value: userId }] }],
});

/** Counts the page's requests for /app-settings. Each answer sets up the sign-in again. */
export function countSettingsLoads(page: Page): () => number {
  let loads = 0;
  page.on("request", (sent) => {
    if (new URL(sent.url()).pathname === "/app-settings") loads += 1;
  });
  return () => loads;
}

/** Waits for the next load of an address, such as the one after a save */
export const nextLoad = (page: Page, pathname: string) =>
  page.waitForResponse(
    (answer) => answer.request().method() === "GET" && new URL(answer.url()).pathname === pathname,
  );

/** Adds an organization from its list, then waits for the list to load again. */
export async function addOrganization(page: Page, name: string) {
  const reloaded = nextLoad(page, "/api/organizations");
  await button(page, "Add organization").click();
  await page.getByLabel("Name").fill(name);
  await page.getByRole("dialog").getByRole("button", { name: "Add organization" }).click();
  await expect(message(page, `${name} added`)).toBeVisible();
  await reloaded;
}

/** The id of the record with this name, as Alex Rivera sees it */
export async function idOf(page: Page, kind: string, name: string): Promise<number> {
  const records = await (await page.request.get(`/api/${kind}`, { headers: AS_ALEX })).json();
  return records.find((record: { name: string }) => record.name === name).id;
}
