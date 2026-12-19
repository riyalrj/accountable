import type { Page, Route } from "@playwright/test";

import { expect } from "./app";

export const column = (page: Page, stage: string) =>
  page.getByRole("region", { name: stage, exact: true });
export const card = (page: Page, name: string) =>
  page
    .getByRole("main")
    .getByRole("link")
    .filter({ has: page.getByRole("heading", { name, exact: true }) });

/** The names on a column's cards, from the top */
export const cards = (page: Page, stage: string) =>
  column(page, stage).getByRole("heading", { level: 3 });

export async function openBoard(page: Page) {
  await page.goto("/pipeline");
  await expect(page.getByRole("region")).not.toHaveCount(0);
  await expect(column(page, "New")).toBeVisible();
}

async function boxOf(page: Page, name: string) {
  let box: { x: number; y: number; width: number; height: number } | null = null;
  // Just after a drop, the card is still being put into its new column.
  await expect(async () => {
    await card(page, name).scrollIntoViewIfNeeded({ timeout: 500 });
    box = await card(page, name).boundingBox();
    expect(box).not.toBeNull();
  }).toPass({ timeout: 5000 });
  return box!;
}

/** Picks a card up with the mouse and lets it go with its middle at a point. */
async function dragTo(page: Page, name: string, x: number, y: number) {
  const from = await boxOf(page, name);
  const middle = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x, middle.y + 8);
  await page.mouse.move(x, y, { steps: 12 });
  // The other cards take a moment to make room.
  await page.waitForTimeout(250);
  await page.mouse.up();
}

/** Drops it in the place of another card, which makes room. */
export async function dragOnto(page: Page, name: string, other: string) {
  const { x, y, width, height } = await boxOf(page, other);
  await dragTo(page, name, x + width / 2, y + height / 2 - 12);
}

/** Drops it in the space below a column's last card, or anywhere in an empty column. */
export async function dragToEnd(page: Page, name: string, stage: string) {
  const { x, y, width, height } = (await column(page, stage).boundingBox())!;
  await dragTo(page, name, x + width / 2, y + height - 30);
}

const A_MOVE = /\/api\/deals\/\d+\/move$/;

/** Does something that moves a card, and waits for the save, so a refresh can't cut it off. */
export async function save(page: Page, move: () => Promise<void>) {
  const saved = page.waitForResponse(A_MOVE);
  await move();
  await saved;
}

/** Holds back every save of a move until they're let go. */
export async function holdMoves(page: Page) {
  const held: Route[] = [];
  let holding = true;
  let saved = 0;
  page.on("response", (response) => {
    if (A_MOVE.test(response.url())) saved += 1;
  });
  await page.route(A_MOVE, (route) => {
    if (!holding) return route.continue();
    held.push(route);
  });
  return {
    sent: () => held.length,
    letGo: async (moves: number) => {
      holding = false;
      await Promise.all(held.map((route) => route.continue()));
      await expect.poll(() => saved).toBe(moves);
    },
  };
}
