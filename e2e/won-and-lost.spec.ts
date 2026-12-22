import type { Page } from "@playwright/test";

import { button, expect, FAILED_REQUEST, message, row, test } from "./app";
import { card, cards, column, dragOnto, openBoard, save } from "./board";
import { teamShortDate } from "./dates";

// A deal at 25%, whose main contact isn't a customer yet
const DEAL = "Claims portal";
const WON = "Deal won. Grace Okafor is now a customer.";

// The team's today, which is another day in the browser for most of the day
const today = teamShortDate;

async function status(page: Page, contact: string) {
  await page.goto("/contacts");
  return row(page, contact);
}

/** Everything written on the dashboard */
async function dashboard(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /^Open pipeline/ })).toBeVisible();
  return page.locator("main").innerText();
}

test("Won sets today's date and makes the main contact a customer", async ({ page }) => {
  await openBoard(page);
  await dragOnto(page, DEAL, "Support renewal");
  await expect(message(page, WON)).toBeVisible();
  await expect(card(page, DEAL)).toContainText(`100%${today()}`);
  await expect(column(page, "Won")).toContainText("$795,850$795,850 expected");
  await expect(await status(page, "Grace Okafor")).toContainText("Customer");

  const shown = await dashboard(page);
  expect(shown).toContain("Open pipeline, 23 deals");
  expect(shown).toContain("$795,850");
  await expect(page.getByRole("listitem").filter({ hasText: DEAL }).first()).toContainText(
    "Moved from Qualified to Won",
  );
});

test("Undo puts everything back", async ({ page }) => {
  const figures = await dashboard(page);
  await openBoard(page);
  const before = {
    card: await card(page, DEAL).textContent(),
    qualified: await cards(page, "Qualified").allTextContents(),
    won: await cards(page, "Won").allTextContents(),
  };
  await dragOnto(page, DEAL, "Support renewal");
  await expect(message(page, WON)).toBeVisible();
  await button(page, "Undo").click();
  await expect(message(page, `${DEAL} is back in Qualified`)).toBeVisible();
  await page.reload();
  await expect(cards(page, "Qualified")).toHaveText(before.qualified);
  await expect(cards(page, "Won")).toHaveText(before.won);
  expect(await card(page, DEAL).textContent()).toBe(before.card);

  await card(page, DEAL).click();
  await expect(page.getByText("Moved from New to Qualified")).toBeVisible();
  await expect(page.getByText("Moved from Qualified to Won")).toHaveCount(0);
  await expect(await status(page, "Grace Okafor")).toContainText("Qualified");
  expect(await dashboard(page)).toBe(figures);
});

test.describe("after a later change", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });

  test("Undo is refused, with the reason, and changes nothing", async ({ page }) => {
    await openBoard(page);
    await dragOnto(page, DEAL, "Support renewal");
    await expect(message(page, WON)).toBeVisible();
    await save(page, () => dragOnto(page, DEAL, "Fleet tracking"));
    await expect(cards(page, "Negotiation")).toContainText([DEAL]);
    await button(page, "Undo").click();
    await expect(
      message(page, "The deal's stage has changed since the move, so it can't be undone."),
    ).toBeVisible();
    await expect(cards(page, "Negotiation")).toContainText([DEAL]);
  });
});

test("Lost sets the date and leaves the contact alone", async ({ page }) => {
  await openBoard(page);
  await dragOnto(page, DEAL, "Digital signs");
  await expect(message(page, `${DEAL} marked as lost.`)).toBeVisible();
  await expect(card(page, DEAL)).toContainText(`0%${today()}`);
  await expect(await status(page, "Grace Okafor")).toContainText("Qualified");
});
