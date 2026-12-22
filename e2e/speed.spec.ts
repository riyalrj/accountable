import type { Page } from "@playwright/test";

import { expect, fillWithLargeData, message, names, test } from "./app";
import { card, cards, column, openBoard } from "./board";

// Recording a trace slows the browser down.
test.use({ trace: "off" });
test.beforeEach(() => fillWithLargeData());

const TIMES = 5;

const IF_SLOW =
  "First run it again by itself, because a busy computer is slow too: npm run test:e2e -- speed";

/** The middle of five measurements, so one slow moment on a busy computer doesn't count */
async function usual(name: string, measure: (time: number) => Promise<number>) {
  const taken: number[] = [];
  for (let time = 0; time < TIMES; time++) taken.push(await measure(time));
  const middle = taken.sort((a, b) => a - b)[Math.floor(TIMES / 2)];
  console.log(`      ${name}: ${Math.round(middle)} ms (${taken.map(Math.round).join(", ")})`);
  return middle;
}

/**
 * How long it takes, in the browser, from an event such as a click until part of the page has
 * changed and been drawn.
 */
async function response(page: Page, event: string, part: string, act: () => Promise<void>) {
  const taken = await page.evaluateHandle(
    ([event, part]) => {
      const result = { time: 0 };
      const element = document.querySelector(part)!;
      const before = element.textContent;
      let start = 0;
      window.addEventListener(event, (e) => (start = e.timeStamp), { capture: true, once: true });
      const watch = new MutationObserver(() => {
        if (!start || element.textContent === before) return;
        watch.disconnect();
        // After the next time the browser draws
        requestAnimationFrame(() => setTimeout(() => (result.time = performance.now() - start)));
      });
      watch.observe(element, { childList: true, subtree: true, characterData: true });
      return result;
    },
    [event, part],
  );
  await act();
  await expect.poll(() => taken.evaluate(({ time }) => time)).toBeGreaterThan(0);
  return taken.evaluate(({ time }) => time);
}

test("every screen shows its data within 1 second", async ({ page }) => {
  test.setTimeout(180_000);
  // The first time, the browser is also fetching the app itself, however much data there is.
  for (let time = 0; time < 3; time++) {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Recent activity" })).toBeVisible();
  }
  for (const [address, shown] of [
    ["/", () => page.getByRole("heading", { name: "Recent activity" })],
    ["/organizations", () => names(page).nth(49)],
    ["/contacts", () => names(page).nth(49)],
    ["/deals", () => names(page).nth(49)],
    ["/pipeline", () => cards(page, "Lost").nth(80)],
    ["/organizations/7", () => page.getByRole("link", { name: "Larkspur Person 007" })],
    ["/contacts/8", () => page.locator("time").first()],
    ["/deals/8", () => page.locator("time").first()],
  ] as const) {
    const time = await usual(address, async () => {
      await page.goto("about:blank");
      const start = performance.now();
      await page.goto(address, { waitUntil: "commit" });
      await shown().waitFor({ state: "attached" });
      return performance.now() - start;
    });
    expect.soft(time, `${address}. ${IF_SLOW}`).toBeLessThan(1000);
  }
});

test("a search and a sort respond within 0.1 seconds", async ({ page }) => {
  for (const address of ["/organizations", "/contacts", "/deals"]) {
    await page.goto(address);
    await expect(names(page)).toHaveCount(50);

    const search = page.getByRole("searchbox");
    const letters = await usual(`${address}, a letter in the search`, (time) =>
      response(page, "keydown", "tbody", () => search.press("34789"[time])).then(async (taken) => {
        await search.fill("");
        await expect(names(page)).toHaveCount(50);
        return taken;
      }),
    );
    expect.soft(letters, `${address} search. ${IF_SLOW}`).toBeLessThan(100);

    const heading = page.getByRole("columnheader", { name: "Name" }).getByRole("button");
    const sort = await usual(`${address}, a sort`, () =>
      response(page, "click", "tbody", () => heading.click()),
    );
    expect.soft(sort, `${address} sort. ${IF_SLOW}`).toBeLessThan(100);
  }
});

test("the totals change within 0.1 seconds of dropping a card", async ({ page }) => {
  await openBoard(page);
  await expect(cards(page, "New")).toHaveCount(83);

  const move = await usual("a card move", async () => {
    const name = (await cards(page, "New").first().textContent())!;
    const from = (await card(page, name).boundingBox())!;
    const to = (await column(page, "Proposal").boundingBox())!;
    await page.mouse.move(from.x + 90, from.y + 30);
    await page.mouse.down();
    await page.mouse.move(from.x + 90, from.y + 40);
    await page.mouse.move(to.x + 90, from.y + 60, { steps: 10 });
    await page.waitForTimeout(400);
    const taken = await response(page, "mouseup", "main dl", () => page.mouse.up());
    await expect(cards(page, "Proposal")).toContainText([name]);
    await page.waitForTimeout(300);
    return taken;
  });
  expect(move, `A card move. ${IF_SLOW}`).toBeLessThan(100);
  await expect(message(page, /couldn't|can't/)).toHaveCount(0);
});

test("the top bar's search shows its results within 0.5 seconds of the last letter", async ({
  page,
}) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Search organizations, contacts and deals" });
  // Each letter finds 10 of the 99 organizations found before it.
  const taken = await usual("a letter in the top bar's search", async (time) => {
    await box.fill("Company 0");
    await expect(page.getByRole("group", { name: "Organizations, 5 of 99" })).toBeVisible();
    return response(page, "keydown", "[role=listbox]", () => box.press("34789"[time]));
  });
  expect(taken, `The top bar's search. ${IF_SLOW}`).toBeLessThan(500);
});
