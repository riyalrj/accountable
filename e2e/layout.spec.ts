import { AS_ALEX, expect, test } from "./app";
import { card, column, openBoard } from "./board";

const SCREENS = ["/", "/organizations", "/contacts", "/deals", "/pipeline"];

for (const width of [1280, 1440]) {
  test(`nothing scrolls sideways at ${width} pixels wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const check = async (screen: string) => {
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(extra, screen).toBe(0);
    };
    for (const address of SCREENS) {
      await page.goto(address);
      await expect(page.locator("main").getByText(/\$|@/).first()).toBeVisible();
      await check(address);
    }
    // And one record of each kind
    for (const [address, name] of [
      ["/organizations", "Harbor Foods"],
      ["/contacts", "Grace Okafor"],
      ["/deals", "Till replacement"],
    ]) {
      await page.goto(`${address}?search=${name}`);
      await page.getByRole("link", { name, exact: true }).first().click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
      await check(name);
    }
  });
}

test("all six columns fit at 1440 pixels wide", async ({ page }) => {
  await openBoard(page);
  for (const stage of ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]) {
    await expect(column(page, stage)).toBeInViewport();
    const { x, width } = (await column(page, stage).boundingBox())!;
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + width, stage).toBeLessThanOrEqual(1440);
    expect(width).toBeGreaterThan(200);
  }
});

test("the names of the months don't run into each other", async ({ page }) => {
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const bars = page.getByRole("application", { name: /^Deals won/ });
    // "Nov", or "N" on a narrow chart
    const months = bars.getByText(/^[A-Z]([a-z]{2})?$/);
    await expect(months).toHaveCount(12);
    const gaps = await months.evaluateAll((labels) => {
      const boxes = labels.map((label) => label.getBoundingClientRect());
      return boxes.slice(1).map((box, index) => box.left - boxes[index].right);
    });
    expect(Math.min(...gaps), `at ${width}`).toBeGreaterThan(2);
  }
});

test("nothing short is cut off at 1280 pixels wide", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  /** What's written in the cells, or the parts, that are too narrow for it */
  const cutOff = (selector: string) =>
    page
      .locator(selector)
      .evaluateAll((parts) =>
        parts.filter((part) => part.scrollWidth > part.clientWidth).map((part) => part.textContent),
      );

  await page.goto("/contacts");
  await expect(page.locator("tbody tr")).toHaveCount(45);
  expect(await cutOff("tbody td:nth-child(5), tbody td:nth-child(6)"), "phone and status").toEqual(
    [],
  );
  await page.goto("/deals");
  await expect(page.locator("tbody tr")).toHaveCount(50);
  expect(await cutOff("tbody td:nth-child(n + 4)"), "stage, value, probability and date").toEqual(
    [],
  );

  // The longest a card has to show
  const added = await page.request.post("/api/deals", {
    data: { name: "National rollout", value: 1_250_000, stage: "Won" },
    headers: AS_ALEX,
  });
  expect(added.ok()).toBe(true);
  await openBoard(page);
  await expect(card(page, "National rollout")).toContainText("$1.25M100%");
  expect(
    await cutOff("main section header p, main section a p:not(.truncate)"),
    "on the board",
  ).toEqual([]);
  const tops = await page
    .locator("main section")
    .evaluateAll((all) =>
      all.map((one) => Math.round(one.querySelector("a")!.getBoundingClientRect().top)),
    );
  expect(new Set(tops).size, "the cards start at the same height in every column").toBe(1);
});

test("the top bar's search takes the room that's left, up to 280 pixels", async ({ page }) => {
  const box = page.getByRole("combobox", { name: "Search organizations, contacts and deals" });
  const widths: Record<number, number> = {};
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    widths[width] = (await box.boundingBox())!.width;
    const date = page.locator("header p.num");
    expect(await date.evaluate((p) => p.scrollWidth <= p.clientWidth), "the date").toBe(true);
  }
  expect(widths[1280], "at 1280").toBeGreaterThan(150);
  expect(widths[1280], "at 1280").toBeLessThan(280);
  expect(widths[1440], "at 1440").toBe(280);
});
