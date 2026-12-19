import type { Page } from "@playwright/test";

import { button, choose, expect, message, test } from "./app";

async function open(page: Page, section: string, name: string) {
  await page.goto(`/${section}?search=${name}`);
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
}

/** The entry on the timeline that says this */
const entry = (page: Page, text: string) => page.getByRole("listitem").filter({ hasText: text });

async function log(page: Page, type: string, description: string, followUp?: string) {
  await button(page, "Log activity").click();
  const form = page.getByRole("dialog");
  await form.getByText(type, { exact: true }).click();
  await form.getByLabel("What happened").fill(description);
  if (followUp) await form.getByLabel("Follow up on").fill(followUp);
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(message(page, `${type} logged`)).toBeVisible();
}

const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString("sv-SE");
};

for (const [section, name] of [
  ["contacts", "Grace Okafor"],
  ["deals", "Claims portal"],
]) {
  test(`log, edit, mark done and delete on a page in ${section}`, async ({ page }) => {
    await open(page, section, name);
    await log(page, "Call", "Asked about the renewal", inDays(0));
    // The newest is first, and everything's still there after a refresh.
    await page.reload();
    await expect(
      page
        .getByRole("listitem")
        .filter({ has: page.locator("time") })
        .first(),
    ).toContainText("Asked about the renewal");
    const call = entry(page, "Asked about the renewal");
    await expect(call).toContainText("Follow up today");

    await call.getByRole("button", { name: /^Edit/ }).click();
    await page.getByLabel("What happened").fill("Asked about the renewal price");
    await button(page, "Save changes").click();
    await expect(call).toContainText("Asked about the renewal price");

    await call.getByRole("button", { name: /^Mark done/ }).click();
    await expect(call).toContainText("Follow-up done");
    await page.reload();
    await call.getByRole("button", { name: /^Mark not done/ }).click();
    await expect(call).toContainText("Follow up today");

    await call.getByRole("button", { name: /^Edit/ }).click();
    await page.getByLabel("Follow up on").clear();
    await button(page, "Save changes").click();
    await expect(call.getByRole("button", { name: /^Mark/ })).toHaveCount(0);

    await call.getByRole("button", { name: /^Delete/ }).click();
    await button(page, "Delete").click();
    await expect(message(page, "Call deleted")).toBeVisible();
    await page.reload();
    await expect(button(page, "Log activity")).toBeVisible();
    await expect(call).toHaveCount(0);
  });
}

test("what's logged on a deal shows on its main contact's page, with the deal's name", async ({
  page,
}) => {
  await open(page, "deals", "Claims portal");
  await log(page, "Email", "Sent the claims checklist");
  await page.getByRole("link", { name: "Grace Okafor" }).click();
  const email = entry(page, "Sent the claims checklist");
  await expect(email.getByRole("link", { name: "Claims portal" })).toBeVisible();
  await email.getByRole("link", { name: "Claims portal" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Claims portal");
});

test("changing the stage in the form adds an entry to the deal and its main contact", async ({
  page,
}) => {
  await open(page, "deals", "Claims portal");
  await button(page, "Edit Claims portal").click();
  await choose(page, "Stage", "Negotiation");
  await button(page, "Save changes").click();
  const move = entry(page, "Moved from Qualified to Negotiation");
  await expect(move).toBeVisible();
  await expect(move.getByRole("button")).toHaveCount(0);
  await page.getByRole("link", { name: "Grace Okafor" }).click();
  await expect(move.getByRole("link", { name: "Claims portal" })).toBeVisible();
});
