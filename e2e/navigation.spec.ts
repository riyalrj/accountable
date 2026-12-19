import { expect, test } from "./app";

const SECTIONS = [
  ["Dashboard", "/"],
  ["Organizations", "/organizations"],
  ["Contacts", "/contacts"],
  ["Deals", "/deals"],
  ["Pipeline", "/pipeline"],
];

test("the app opens on the dashboard, and every section is one click away", async ({ page }) => {
  await page.goto("/");
  const sections = page.getByRole("navigation", { name: "Sections" });
  await expect(sections.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  for (const [name, address] of SECTIONS) {
    await sections.getByRole("link", { name }).click();
    await expect(page).toHaveURL(address);
    await expect(page.getByRole("heading", { level: 1, name })).toBeAttached();
    await expect(sections.locator("[aria-current]")).toHaveText(name);
    await expect(page).toHaveTitle(`${name} - Accountable`);
  }
});

test("refresh and Back work", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Deals" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
});

test("an address that doesn't exist says so and links to the dashboard", async ({ page }) => {
  await page.goto("/nothing-here");
  await expect(page.getByRole("heading", { name: "This page doesn't exist" })).toBeVisible();
  await page.getByRole("link", { name: "Go to the dashboard" }).click();
  await expect(page).toHaveURL("/");
});
