import type { Locator, Page } from "@playwright/test";

import { button, expect, heading, message, test } from "./app";
import { teamDay } from "./dates";

const money = (value: number) => `$${Math.round(value).toLocaleString("en-US")}`;
const followUps = (page: Page) =>
  page.getByRole("listitem").filter({ has: page.getByRole("button", { name: /^Mark done/ }) });

type Row = { stage: string; value: number; probability: number };

/** Every deal, read from the Deals table */
async function dealsTable(page: Page): Promise<Row[]> {
  await page.goto("/deals");
  const rows: Row[] = [];
  const read = async (count: number) => {
    await expect(page.locator("tbody tr")).toHaveCount(count);
    const cells = await page
      .locator("tbody tr")
      .evaluateAll((all) =>
        all.map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent ?? "")),
      );
    for (const [, , , stage, value, probability] of cells) {
      rows.push({
        stage: stage.trim(),
        value: Number(value.replace(/[$,]/g, "")),
        probability: parseInt(probability),
      });
    }
  };
  await read(50);
  await button(page, "Next").click();
  await read(12);
  return rows;
}

test("the figures match the Deals table", async ({ page }) => {
  const rows = await dealsTable(page);
  const open = rows.filter(({ stage }) => stage !== "Won" && stage !== "Lost");
  const value = (deals: Row[]) => deals.reduce((sum, deal) => sum + deal.value, 0);
  const expected = (deals: Row[]) =>
    deals.reduce((sum, deal) => sum + deal.value * deal.probability, 0) / 100;

  await page.goto("/");
  await expect(page.getByRole("heading", { name: /^Open pipeline/ }).locator("..")).toHaveText(
    `Open pipeline, ${open.length} deals${money(value(open))}`,
  );
  await expect(page.getByRole("heading", { name: "Expected revenue" }).locator("..")).toHaveText(
    `Expected revenue${money(expected(open))}`,
  );
  for (const stage of ["New", "Qualified", "Proposal", "Negotiation"]) {
    const deals = open.filter((deal) => deal.stage === stage);
    await expect(
      page.getByRole("button", {
        name: `${stage}: ${money(expected(deals))} expected of ${money(value(deals))}`,
      }),
    ).toBeVisible();
  }
});

test("exact figures show on hover and from the keyboard", async ({ page }) => {
  await page.goto("/");
  const figure = page.getByRole("status");
  const bars = page.getByRole("application", { name: /^Deals won/ });
  const line = page.getByRole("application", { name: /^Revenue won/ });

  await bars.focus();
  const first = await figure.filter({ hasText: "won" }).textContent();
  await page.keyboard.press("ArrowRight");
  await expect(figure.filter({ hasText: "won" })).not.toHaveText(first!);

  const box = (await line.boundingBox())!;
  await page.mouse.move(box.x + box.width - 20, box.y + box.height / 2);
  await expect(figure.filter({ hasText: "so far" })).toContainText(/so far\$[\d,]+$/);

  await page.getByRole("button", { name: /^Proposal: .* expected/ }).hover();
  await expect(page.getByRole("tooltip")).toContainText(/Proposal\$[\d,]+ expected of \$[\d,]+/);
});

test("a figure shows above what it's about, without covering it", async ({ page }) => {
  await page.goto("/");
  const place = async (locator: Locator) => {
    const { x, y, width, height } = (await locator.boundingBox())!;
    return { middle: x + width / 2, top: y, bottom: y + height };
  };

  const third = page
    .getByRole("application", { name: /^Deals won/ })
    .locator("path")
    .nth(2);
  // Measured first, because the chart draws the bar that's pointed at last.
  const bar = await place(third);
  await third.hover();
  const barFigure = await place(page.getByRole("status").filter({ hasText: "won" }));
  expect(barFigure.bottom).toBeLessThan(bar.top);
  expect(Math.abs(barFigure.middle - bar.middle)).toBeLessThan(2);

  await page.getByRole("button", { name: /^Proposal: .* expected/ }).hover();
  const name = page.getByRole("heading", { name: "Proposal", exact: true });
  const blockFigure = await place(page.getByRole("tooltip").locator("xpath=.."));
  expect(blockFigure.bottom).toBeLessThanOrEqual((await place(name)).top);
});

test("eight follow-ups show until you ask for them all", async ({ page }) => {
  await page.goto("/");
  await expect(followUps(page)).toHaveCount(8);
  await expect(followUps(page).first()).toContainText("4 days overdue");
  await button(page, "Show all 11").click();
  await expect(followUps(page)).toHaveCount(11);
  await button(page, "Show the first 8").click();
  await expect(followUps(page)).toHaveCount(8);
});

test("a new follow-up appears, and goes when it's marked done", async ({ page }) => {
  await page.goto("/contacts?search=Grace Okafor");
  await page.getByRole("link", { name: "Grace Okafor", exact: true }).click();
  await button(page, "Log activity").click();
  const form = page.getByRole("dialog");
  await form.getByLabel("What happened").fill("Wants a price by tonight");
  await form.getByLabel("Follow up on").fill(teamDay());
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(form).toHaveCount(0);

  await page.getByRole("link", { name: "Dashboard" }).click();
  const added = followUps(page).filter({ hasText: "Wants a price by tonight" });
  await expect(added).toContainText("Today");
  await added.getByRole("button", { name: /^Mark done/ }).click();
  await expect(message(page, "Marked done")).toBeVisible();
  await expect(added).toHaveCount(0);
  await page.reload();
  await expect(followUps(page)).toHaveCount(8);
  await expect(added).toHaveCount(0);
});

test("links go to the right record", async ({ page }) => {
  await page.goto("/");
  await followUps(page).first().getByRole("link").click();
  await expect(heading(page)).toHaveText("Till replacement");
  await page.goBack();
  await page
    .getByRole("listitem")
    .filter({ hasText: "Left a voicemail" })
    .getByRole("link", { name: "Omar Farouk" })
    .click();
  await expect(heading(page)).toHaveText("Omar Farouk");
});
