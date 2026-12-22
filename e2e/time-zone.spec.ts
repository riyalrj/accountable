import { button, expect, idOf, message, test } from "./app";
import { card, dragToEnd, openBoard, save } from "./board";
import { teamDateInWords, teamDay, teamShortDate } from "./dates";
import { BROWSER_ZONE } from "./settings";

test("the top bar, a win and Today are the team's, with the browser on another day", async ({
  page,
}) => {
  const browserDay = new Date().toLocaleDateString("sv-SE", { timeZone: BROWSER_ZONE });
  // The team is 22 hours ahead, so they're on the same day for only 2 hours in every 24.
  test.skip(browserDay === teamDay(), "the team and the browser are on the same day just now");

  await page.goto("/");
  await expect(page.getByRole("banner").getByText(teamDateInWords())).toBeVisible();

  // A win closes on the team's today.
  await openBoard(page);
  await save(page, () => dragToEnd(page, "Claims portal", "Won"));
  await expect(card(page, "Claims portal")).toContainText(`100%${teamShortDate()}`);

  // A follow-up for the team's today is due today, and one for the browser's today isn't.
  const id = await idOf(page, "contacts", "Grace Okafor");
  await page.goto(`/contacts/${id}`);
  for (const [description, day] of [
    ["Due on the team's day", teamDay()],
    ["Due on the browser's day", browserDay],
  ]) {
    await button(page, "Log activity").click();
    const form = page.getByRole("dialog");
    await form.getByLabel("What happened").fill(description);
    await form.getByLabel("Follow up on").fill(day);
    await form.getByRole("button", { name: "Log activity" }).click();
    await expect(message(page, "Note logged")).toBeVisible();
  }
  const entry = (text: string) => page.getByRole("listitem").filter({ hasText: text });
  await expect(entry("Due on the team's day")).toContainText("Follow up today");
  await expect(entry("Due on the browser's day")).not.toContainText("Follow up today");
});

test("the activity form says the time is the team's, because the browser shows another", async ({
  page,
}) => {
  const id = await idOf(page, "contacts", "Grace Okafor");
  await page.goto(`/contacts/${id}`);
  await button(page, "Log activity").click();
  await expect(
    page.getByRole("dialog").getByText("In the team's time zone, Pacific/Kiritimati"),
  ).toBeVisible();
});
