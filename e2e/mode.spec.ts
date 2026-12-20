import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium, type Locator, type Page } from "@playwright/test";

import {
  button,
  expect,
  heading,
  message,
  type Mode,
  MODES,
  openIn,
  runCommand,
  switchTo,
  test,
} from "./app";
import { card, column, openBoard } from "./board";

/** The spec's colors for each part of a screen */
const COLORS = {
  light: {
    page: "#f0f4f5",
    panel: "#ffffff",
    floating: "#ffffff",
    message: ["#073b4c", "#ffffff"],
    chosen: ["#073b4c", "#ffffff"],
    won: "#073b4c",
    wonColumn: "#d3dcdf",
    focus: "#0d6e8e",
  },
  dark: {
    page: "#04232e",
    panel: "#000000",
    floating: "#073b4c",
    message: ["#073b4c", "#cdd8db"],
    chosen: ["#cdd8db", "#073b4c"],
    won: "#cdd8db",
    wonColumn: "#3a484e",
    focus: "#64b3cd",
  },
} as const;

/** #073b4c the way the browser gives it: rgb(7, 59, 76) */
const rgb = (hex: string) =>
  `rgb(${[1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)).join(", ")})`;

const hasBackground = (part: Locator, color: string) =>
  expect(part).toHaveCSS("background-color", rgb(color));

async function hasColors(part: Locator, [background, text]: readonly [string, string]) {
  await hasBackground(part, background);
  await expect(part).toHaveCSS("color", rgb(text));
}

/** The page has the mode's background, and its button offers the other mode. */
async function expectMode(page: Page, mode: Mode) {
  await hasBackground(page.locator("body"), COLORS[mode].page);
  await expect(switchTo(page, mode === "dark" ? "light" : "dark")).toBeVisible();
}

test("the button is on every screen, and the mode carries across them (G7)", async ({ page }) => {
  await page.goto("/");
  await switchTo(page, "dark").click();
  await expectMode(page, "dark");

  const sections = page.getByRole("navigation", { name: "Sections" });
  for (const [section, record] of [
    ["Dashboard"],
    ["Organizations", "Harbor Foods"],
    ["Contacts", "Grace Okafor"],
    ["Deals", "Till replacement"],
    ["Pipeline"],
  ]) {
    await sections.getByRole("link", { name: section }).click();
    await expect(heading(page)).toHaveText(section);
    await expectMode(page, "dark");
    if (!record) continue;
    await page.getByRole("searchbox").fill(record);
    await page.getByRole("link", { name: record, exact: true }).first().click();
    await expect(heading(page)).toHaveText(record);
    await expectMode(page, "dark");
  }

  await page.goto("/nothing-here");
  await expect(heading(page)).toHaveText("This page doesn't exist");
  await expectMode(page, "dark");
  await switchTo(page, "light").click();
  await expectMode(page, "light");
});

test("switching works from the keyboard, and leaves the screen as it was (G7)", async ({
  page,
}) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: /^Customer/ }).click();
  await page.getByRole("searchbox").fill("example");
  const address = "/contacts?search=example&status=customer";
  await expect(page).toHaveURL(address);
  const rows = page.locator("tbody tr");
  const before = await rows.allInnerTexts();
  expect(before).not.toEqual([]);

  await page.getByRole("link", { name: "Pipeline" }).focus();
  await page.keyboard.press("Tab");
  await expect(switchTo(page, "dark")).toBeFocused();
  await page.evaluate(() => window.scrollTo(0, 150));
  for (const [key, mode] of [
    ["Enter", "dark"],
    ["Space", "light"],
  ] as const) {
    await page.keyboard.press(key);
    await expectMode(page, mode);
    await expect(switchTo(page, mode === "dark" ? "light" : "dark")).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(150);
    await expect(page).toHaveURL(address);
    await expect(page.getByRole("searchbox")).toHaveValue("example");
    expect(await rows.allInnerTexts()).toEqual(before);
  }
});

test("everything changes at once, without some parts fading behind the rest (G7)", async ({
  page,
}) => {
  await page.goto("/contacts");
  await expect(page.locator("tbody tr")).toHaveCount(45);
  const fading = await switchTo(page, "dark").evaluate((button: HTMLElement) => {
    button.click();
    return document.getAnimations().length;
  });
  expect(fading).toBe(0);
  await expectMode(page, "dark");
});

test.describe("on a computer set to dark", () => {
  test.use({ colorScheme: "dark" });

  test("the app opens in light mode until dark is chosen (G8)", async ({ page }) => {
    await page.goto("/");
    await expectMode(page, "light");
  });
});

test("the choice is kept after a refresh, in a new tab and when the data changes (G8)", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await switchTo(page, "dark").click();
  await page.reload();
  await expectMode(page, "dark");

  const newTab = await context.newPage();
  await newTab.goto("/deals");
  await expectMode(newTab, "dark");
  await newTab.close();

  for (const command of ["clear", "seed"] as const) {
    runCommand(command);
    await page.reload();
    await expectMode(page, "dark");
  }

  await switchTo(page, "light").click();
  await page.reload();
  await expectMode(page, "light");
});

test("the choice is kept when the browser is closed and opened again (G8)", async ({
  baseURL,
  channel,
}) => {
  // Outside the repo, because the check for leaked secrets stops at the keys Chrome makes for itself.
  const profile = await mkdtemp(join(tmpdir(), "accountable-browser-"));
  const visit = async (look: (page: Page) => Promise<void>) => {
    const browser = await chromium.launchPersistentContext(profile, { baseURL, channel });
    try {
      const page = await browser.newPage();
      await page.goto("/");
      await look(page);
    } finally {
      await browser.close();
    }
  };

  try {
    await visit(async (page) => {
      await switchTo(page, "dark").click();
      await expectMode(page, "dark");
    });
    await visit((page) => expectMode(page, "dark"));
  } finally {
    // Chrome can hold on to its files for a moment after it closes.
    await rm(profile, { recursive: true, maxRetries: 10, retryDelay: 200 });
  }
});

test("a dark screen never opens white (G8)", async ({ page }) => {
  await page.goto("/");
  await switchTo(page, "dark").click();

  let letGo = () => {};
  const held = new Promise<void>((resolve) => (letGo = resolve));
  await page.route("/src/main.tsx", async (route) => {
    await held;
    await route.continue();
  });
  await page.reload({ waitUntil: "commit" });
  // The browser has drawn something, and the app's own code hasn't run.
  await page.waitForFunction(() => performance.getEntriesByName("first-paint").length > 0);
  await expect(page.locator("#root")).toBeEmpty();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    rgb(COLORS.dark.page),
  );

  letGo();
  await expectMode(page, "dark");
});

test.describe("when the browser won't keep anything", () => {
  test("the app still opens, and the button still works", async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("Access is denied for this document.", "SecurityError");
        },
      }),
    );
    await page.goto("/");
    await expectMode(page, "light");
    await switchTo(page, "dark").click();
    await expectMode(page, "dark");
    await page.reload();
    await expectMode(page, "light");
  });
});

for (const mode of MODES) {
  test(`everything has its colors in ${mode} mode`, async ({ page }) => {
    const colors = COLORS[mode];
    await openIn(page, mode);
    await expectMode(page, mode);
    // The browser's own scroll bars and calendar go by this.
    await expect(page.locator("html")).toHaveCSS("color-scheme", mode);
    await hasColors(page.locator("header [aria-current]"), colors.chosen);
    await hasBackground(page.locator("main section").first(), colors.panel);
    const bar = page
      .getByRole("application", { name: /^Deals won/ })
      .locator(".recharts-bar-rectangle path");
    await expect(bar.first()).toHaveCSS("fill", rgb(colors.won));
    await bar.last().hover();
    await hasColors(page.getByRole("status").locator("> div"), colors.message);

    await page.getByRole("link", { name: "Contacts" }).click();
    await hasColors(page.getByRole("button", { pressed: true }), colors.chosen);
    await button(page, "Add contact").click();
    await hasBackground(page.getByRole("dialog"), colors.floating);
    await page.getByRole("combobox", { name: "Status" }).click();
    await hasBackground(page.getByRole("listbox"), colors.floating);

    await openBoard(page);
    await hasBackground(column(page, "Won"), colors.wonColumn);
    const moved = card(page, "Claims portal");
    await hasBackground(moved, colors.panel);
    await moved.focus();
    await page.keyboard.press("Space");
    await hasBackground(moved, colors.floating);
    for (let columns = 0; columns < 3; columns++) await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Space");
    await expect(message(page, /^Deal won/)).toBeVisible();
    const won = page.getByRole("region", { name: /Notifications/ }).getByRole("listitem");
    await hasColors(won, colors.message);
    await won.focus();
    await expect(won).toHaveCSS("outline-color", rgb(colors.focus));
  });
}
