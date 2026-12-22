import type { Page } from "@playwright/test";

import { expect, FAILED_REQUEST, heading, MODES, openIn, test } from "./app";
import { check, tabTo } from "./axe";

const box = (page: Page) =>
  page.getByRole("combobox", { name: "Search organizations, contacts and deals" });
const results = (page: Page) => page.getByRole("listbox", { name: "Search results" });
const result = (page: Page, name: string) =>
  results(page).getByRole("option", { name: new RegExp(`^${name}`) });

test("an organization, a contact and a deal are each found by part of the name, in other capitals (F1, F2, F4)", async ({
  page,
}) => {
  await page.goto("/pipeline");
  await box(page).fill("PERFIELD");
  await expect(result(page, "Copperfield Insurance")).toHaveText(
    "Copperfield InsuranceFinancial services",
  );
  await result(page, "Copperfield Insurance").click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  await expect(heading(page)).toHaveText("Copperfield Insurance");
  await expect(box(page)).toHaveValue("");
  await expect(results(page)).toBeHidden();

  await box(page).fill("isha bEL");
  await expect(result(page, "Aisha Bello")).toHaveText(
    "Aisha BelloFinance Manager, Kestrel Freight",
  );
  await result(page, "Aisha Bello").click();
  await expect(page).toHaveURL(/\/contacts\/\d+$/);
  await expect(heading(page)).toHaveText("Aisha Bello");

  await box(page).fill("  OFFICE upg ");
  await expect(result(page, "Box office upgrade")).toHaveText(
    "Box office upgradeLantern TheatreNew",
  );
  await result(page, "Box office upgrade").click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(heading(page)).toHaveText("Box office upgrade");
});

test("it all works from the keyboard (F6)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /^Open pipeline/ })).toBeVisible();
  await tabTo(page, /^Search organizations, contacts and deals$/);
  await page.keyboard.type("bakery");
  await expect(page.getByRole("status")).toHaveText("2 results");
  await expect(result(page, "Bluebird Bakery")).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("Escape");
  await expect(results(page)).toBeHidden();
  await expect(box(page)).toHaveValue("bakery");
  await expect(box(page)).toBeFocused();

  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(result(page, "Bakery tills")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(heading(page)).toHaveText("Bakery tills");
  await expect(box(page)).toHaveValue("");
  await expect(box(page)).toBeFocused();
});

test("results come in groups of up to 5, with those that start with it first (F3)", async ({
  page,
}) => {
  await page.goto("/");
  await box(page).fill("a");
  await expect(page.getByRole("group", { name: "Organizations, 5 of 15" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Deals, 5 of 41" })).toBeVisible();
  const contacts = page.getByRole("group", { name: "Contacts, 5 of 38" });
  await expect(contacts.getByRole("option")).toHaveText([
    /^Aisha Bello/,
    /^Amy Lindqvist/,
    /^Arjun Mehta/,
    /^Beatriz Costa/,
    /^Camille Roux/,
  ]);
  await expect(page.getByRole("status")).toHaveText("94 results, 15 shown");
});

test("when nothing matches, the list says so (F5)", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("harbour");
  await expect(page.getByRole("status")).toHaveText('Nothing is called "harbour".');
  await expect(
    page.getByText('Nothing is called "harbour".', { exact: true }).first(),
  ).toBeVisible();
});

test.describe("when the search can't be done", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });

  test("it says so, and it can be tried again (F5)", async ({ page }) => {
    await page.route("/api/search?*", (route) =>
      route.fulfill({ status: 500, json: { message: "Something went wrong.", fields: {} } }),
    );
    await page.goto("/");
    await box(page).fill("bakery");
    await expect(page.getByRole("alert")).toHaveText(
      "The search couldn't be doneSomething went wrong.",
    );

    await page.unroute("/api/search?*");
    await result(page, "Try again").click();
    await expect(result(page, "Bluebird Bakery")).toBeVisible();
    await expect(page.getByRole("alert")).toBeHidden();
  });
});

for (const mode of MODES) {
  test(`the results pass the accessibility checks in ${mode} mode`, async ({ page }) => {
    await openIn(page, mode);
    await box(page).fill("a");
    await expect(results(page).getByRole("option")).toHaveCount(15);
    await check(page, `search results, ${mode}`);
    await box(page).fill("harbour");
    await expect(page.getByRole("status")).toHaveText('Nothing is called "harbour".');
    await check(page, `nothing found, ${mode}`);
  });
}

test("the list is 380 pixels wide, lined up with the box's right edge", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("bakery");
  await expect(results(page)).toBeVisible();
  const field = (await box(page).boundingBox())!;
  const list = (await page.locator("[data-radix-popper-content-wrapper] > *").boundingBox())!;
  expect(list.width).toBe(380);
  expect(Math.abs(list.x + list.width - (field.x + field.width))).toBeLessThan(1);
  expect(list.y).toBeGreaterThan(field.y + field.height);
});
