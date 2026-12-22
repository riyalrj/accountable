import { BROWSER_ZONE } from "./settings";
import { button, choose, expect, heading, message, signedInAs, test } from "./app";
import { teamShortDate } from "./dates";

test("one teammate adds a deal, another moves it, and each is named for what they did", async ({
  page,
  browser,
  baseURL,
}) => {
  // Alex adds a deal, and logs a call on it.
  await page.goto("/deals");
  await button(page, "Add deal").click();
  await page.getByLabel("Name").fill("Harbor van lease");
  await page.getByLabel("Value in US dollars").fill("$9,000");
  await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
  await expect(message(page, "Harbor van lease added")).toBeVisible();
  await page.getByRole("link", { name: "Harbor van lease", exact: true }).click();
  await expect(heading(page)).toHaveText("Harbor van lease");
  const address = page.url();
  await expect(page.getByText(`Added by Alex Rivera, ${teamShortDate()}`)).toBeVisible();
  await expect(page.getByText(/Last changed/)).toHaveCount(0);

  // Jordan, in another browser, moves it.
  const other = await browser.newContext({
    baseURL,
    timezoneId: BROWSER_ZONE,
    storageState: signedInAs("made-up-jordan", baseURL!),
  });
  const jordan = await other.newPage();
  await jordan.goto(address);
  await button(jordan, "Edit Harbor van lease").click();
  await choose(jordan, "Stage", "Proposal");
  await button(jordan, "Save changes").click();
  await expect(message(jordan, "Changes saved")).toBeVisible();
  await other.close();

  // Alex sees it the next time the page is opened (G9).
  await page.reload();
  await expect(page.getByText(`Added by Alex Rivera, ${teamShortDate()}`)).toBeVisible();
  await expect(page.getByText(`Last changed by Jordan Lee, ${teamShortDate()}`)).toBeVisible();
  const move = page.getByRole("listitem").filter({ hasText: "Moved from New to Proposal" });
  await expect(move).toContainText("Moved by Jordan Lee");

  await page.goto("/");
  const recent = page
    .getByRole("region", { name: "Recent activity" })
    .or(
      page
        .locator("section")
        .filter({ has: page.getByRole("heading", { name: "Recent activity" }) }),
    );
  const entry = recent
    .getByRole("listitem")
    .filter({ hasText: "Moved from New to Proposal" })
    .first();
  await expect(entry).toContainText("Harbor van lease");
  await expect(entry).toContainText("Jordan Lee");
});
