import { AS_ALEX, button, expect, FAILED_REQUEST, message, row, test } from "./app";
import { card, cards, column, dragOnto, dragToEnd, holdMoves, openBoard, save } from "./board";

// Tall enough for empty space below Negotiation's five cards
test.use({ viewport: { width: 1440, height: 1100 } });

const NEGOTIATION = [
  "Till replacement",
  "Fleet tracking",
  "Clinic network upgrade",
  "Annual support plan",
  "Payroll setup",
];

test("the board shows every deal, with totals for each stage and for the open pipeline", async ({
  page,
}) => {
  await openBoard(page);
  await expect(page.getByRole("main")).toContainText("Open pipeline$759,300");
  await expect(page.getByRole("main")).toContainText("Expected revenue$346,180");
  for (const [stage, count, value, expected] of [
    ["New", 7, "$116,300", "$14,730"],
    ["Qualified", 6, "$207,000", "$53,450"],
    ["Proposal", 6, "$225,500", "$115,450"],
    ["Negotiation", 5, "$210,500", "$162,550"],
    ["Won", 31, "$737,850", "$737,850"],
    ["Lost", 7, "$203,000", "$0"],
  ] as const) {
    await expect(cards(page, stage)).toHaveCount(count);
    await expect(column(page, stage)).toContainText(`${value}${expected} expected`);
  }
  await expect(card(page, "Till replacement")).toContainText(/Maple Row Stores\$39,00075%Late/);
});

test("a card stays exactly where it's dropped, also after a refresh", async ({ page }) => {
  await openBoard(page);
  const check = async (drag: () => Promise<void>, order: string[]) => {
    await save(page, drag);
    await expect(cards(page, "Negotiation")).toHaveText(order);
    await page.reload();
    await expect(cards(page, "Negotiation")).toHaveText(order);
  };
  await expect(cards(page, "Negotiation")).toHaveText(NEGOTIATION);
  const [till, fleet, clinic, support, payroll] = NEGOTIATION;
  const [tour, claims] = ["Showroom tour", "Claims portal"];

  await test.step("lower in its own column", async () => {
    await check(() => dragOnto(page, till, support), [fleet, clinic, support, till, payroll]);
  });
  await test.step("higher in its own column", async () => {
    await check(() => dragOnto(page, payroll, fleet), [payroll, fleet, clinic, support, till]);
  });
  await test.step("in the empty space below the last card", async () => {
    await check(
      () => dragToEnd(page, fleet, "Negotiation"),
      [payroll, clinic, support, till, fleet],
    );
  });
  await test.step("in the middle of another column", async () => {
    await check(() => dragOnto(page, tour, till), [payroll, clinic, support, tour, till, fleet]);
  });
  await test.step("at the end of another column", async () => {
    await check(
      () => dragToEnd(page, claims, "Negotiation"),
      [payroll, clinic, support, tour, till, fleet, claims],
    );
  });
});

test("a card can be dropped in an empty column", async ({ page }) => {
  const deals = await (await page.request.get("/api/deals", { headers: AS_ALEX })).json();
  for (const { id, stage } of deals) {
    if (stage === "Lost") await page.request.delete(`/api/deals/${id}`, { headers: AS_ALEX });
  }
  await openBoard(page);
  await expect(cards(page, "Lost")).toHaveCount(0);
  await dragToEnd(page, "Loyalty app", "Lost");
  await expect(cards(page, "Lost")).toHaveText(["Loyalty app"]);
  await expect(message(page, "Loyalty app marked as lost.")).toBeVisible();
  await page.reload();
  await expect(cards(page, "Lost")).toHaveText(["Loyalty app"]);
});

test("the new stage and probability show in the Deals table and on the timeline", async ({
  page,
}) => {
  await openBoard(page);
  await dragOnto(page, "Claims portal", "Fleet tracking");
  await expect(card(page, "Claims portal")).toContainText("75%");
  await page.getByRole("link", { name: "Deals", exact: true }).click();
  await expect(row(page, "Claims portal")).toContainText("Negotiation");
  await expect(row(page, "Claims portal")).toContainText("75%");
  await page.getByRole("link", { name: "Claims portal" }).click();
  await expect(page.getByText("Moved from Qualified to Negotiation")).toBeVisible();
});

test("totals change before the save has finished", async ({ page }) => {
  await openBoard(page);
  const moves = await holdMoves(page);
  await dragOnto(page, "Claims portal", "Fleet tracking");
  const check = async () => {
    await expect(column(page, "Qualified")).toContainText("$149,000$38,950 expected");
    await expect(column(page, "Negotiation")).toContainText("$268,500$206,050 expected");
    await expect(page.getByRole("main")).toContainText("Expected revenue$375,180");
    await expect(page.getByRole("main")).toContainText("Open pipeline$759,300");
  };
  await check();
  expect(moves.sent()).toBe(1);
  await moves.letGo(1);
  await page.reload();
  await check();
});

test("two quick moves both stick, and are saved in order", async ({ page }) => {
  await openBoard(page);
  const moves = await holdMoves(page);
  await dragOnto(page, "Claims portal", "Fleet tracking");
  await dragOnto(page, "Loyalty app", "Claims portal");
  const order = ["Till replacement", "Loyalty app", "Claims portal", ...NEGOTIATION.slice(1)];
  await expect(cards(page, "Negotiation")).toHaveText(order);
  // The second waits for the first.
  expect(moves.sent()).toBe(1);
  await moves.letGo(2);
  await expect(cards(page, "Negotiation")).toHaveText(order);
  await page.reload();
  await expect(cards(page, "Negotiation")).toHaveText(order);
});

test.describe("a move that can't be saved", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });

  test("sends the card back, says why and leaves other moves alone", async ({ page }) => {
    await openBoard(page);
    const bothDropped = Promise.withResolvers<void>();
    let first = true;
    await page.route("**/api/deals/*/move", async (route) => {
      if (!first) return route.continue();
      first = false;
      await bothDropped.promise;
      await route.fulfill({ status: 502, body: "" });
    });
    await dragOnto(page, "Claims portal", "Fleet tracking");
    await dragOnto(page, "Loyalty app", "Fleet tracking");
    await expect(cards(page, "Negotiation")).toContainText(["Claims portal", "Loyalty app"]);

    bothDropped.resolve();
    await expect(
      message(page, /Claims portal couldn't be moved. .* can't be reached/),
    ).toBeVisible();
    // Loyalty app was dropped in third place, and that's what was saved.
    const [till, fleet, ...rest] = NEGOTIATION;
    const order = [till, fleet, "Loyalty app", ...rest];
    await expect(cards(page, "Negotiation")).toHaveText(order);
    await expect(cards(page, "Qualified")).toContainText(["Claims portal"]);
    await expect(card(page, "Claims portal")).toContainText("25%");
    await page.reload();
    await expect(cards(page, "Negotiation")).toHaveText(order);
  });
});

test("a deal added in a column starts at that stage, at the top", async ({ page }) => {
  await openBoard(page);
  await button(page, "Add a deal at Proposal").click();
  await expect(page.getByRole("combobox", { name: "Stage" })).toHaveText("Proposal");
  await expect(page.getByLabel("Chance of winning, %")).toHaveValue("50");
  await page.getByLabel("Name").fill("Shop signs");
  await page.getByLabel("Value in US dollars").fill("10000");
  await button(page, "Add deal").click();
  await expect(cards(page, "Proposal").first()).toHaveText("Shop signs");
  await expect(column(page, "Proposal")).toContainText("$235,500");
  await page.reload();
  await expect(cards(page, "Proposal").first()).toHaveText("Shop signs");
});

test("a card can be moved with the keyboard", async ({ page }) => {
  await openBoard(page);
  const focused = page.locator(":focus");

  await card(page, "Till replacement").focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await save(page, () => page.keyboard.press("Space"));
  const [till, fleet, clinic, ...rest] = NEGOTIATION;
  await expect(cards(page, "Negotiation")).toHaveText([fleet, clinic, till, ...rest]);
  await expect(focused).toContainText(till);

  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText(/^Proposal, place \d/)).toBeAttached();
  await save(page, () => page.keyboard.press("Space"));
  await expect(cards(page, "Proposal")).toContainText([till]);
  await expect(card(page, till)).toContainText("50%");

  await card(page, fleet).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(cards(page, "Negotiation")).toHaveText([fleet, clinic, ...rest]);
  await expect(cards(page, "Proposal")).toContainText([till]);

  await card(page, fleet).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(fleet);
});

test("a click opens the deal, and a drag doesn't", async ({ page }) => {
  await openBoard(page);
  await save(page, () => dragOnto(page, "Till replacement", "Annual support plan"));
  await expect(page).toHaveURL("/pipeline");
  await card(page, "Till replacement").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Till replacement");
  await page.goBack();
  await expect(column(page, "Negotiation")).toBeVisible();
});
