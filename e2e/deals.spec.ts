import { button, choose, expect, heading, message, names, row, test } from "./app";

test("add, edit and delete a deal, with each change still there after a refresh", async ({
  page,
}) => {
  await page.goto("/deals");
  await button(page, "Add deal").click();
  await page.getByLabel("Name").fill("Shop signs");
  await choose(page, "Organization", "Harbor Foods");
  await page.getByLabel("Value in US dollars").fill("$12,400");
  await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
  await expect(message(page, "Shop signs added")).toBeVisible();
  // The newest comes first.
  await expect(names(page).first()).toHaveText("Shop signs");
  await page.reload();
  const deal = row(page, "Shop signs");
  for (const text of ["Harbor Foods", "New", "$12,400", "10%"])
    await expect(deal).toContainText(text);

  await button(page, "Edit Shop signs").click();
  await choose(page, "Stage", "Proposal");
  await expect(page.getByLabel("Chance of winning, %")).toHaveValue("50");
  await page.getByLabel("Chance of winning, %").fill("65");
  await button(page, "Save changes").click();
  await expect(message(page, "Changes saved")).toBeVisible();
  await page.reload();
  await expect(deal).toContainText("Proposal");
  await expect(deal).toContainText("65%");

  await button(page, "Delete Shop signs").click();
  await expect(page.getByRole("alertdialog")).toContainText(
    "Its 1 stage change will be deleted too.",
  );
  await button(page, "Delete").click();
  await expect(message(page, "Shop signs deleted")).toBeVisible();
  await page.reload();
  await expect(names(page).first()).toHaveText("Loyalty app");
});

test("a late deal is marked, until it has a new date or is closed", async ({ page }) => {
  await page.goto("/deals");
  const deal = row(page, "Recipe database");
  await expect(deal).toContainText("Late");
  await page.getByRole("searchbox").fill("late");
  await expect(names(page)).toHaveText([
    "Recipe database",
    "Delivery route planner",
    "Showroom tour",
    "Till replacement",
  ]);
  await page.getByRole("searchbox").clear();

  await button(page, "Edit Recipe database").click();
  await choose(page, "Stage", "Lost");
  await button(page, "Save changes").click();
  await expect(deal).toContainText("Lost");
  await expect(deal).not.toContainText("Late");
});

test("sorts by value and stage, and going to a deal and Back returns to the same view", async ({
  page,
}) => {
  await page.goto("/deals");
  await button(page, "Value").click();
  await button(page, "Value").click();
  await page.getByRole("searchbox").fill("negotiation");
  const inOrder = [
    "Fleet tracking",
    "Clinic network upgrade",
    "Till replacement",
    "Annual support plan",
    "Payroll setup",
  ];
  await expect(names(page)).toHaveText(inOrder);

  await page.getByRole("link", { name: "Till replacement" }).click();
  await expect(heading(page)).toHaveText("Till replacement");
  await page.goBack();
  await expect(names(page)).toHaveText(inOrder);
  await expect(page.getByRole("columnheader", { name: "Value" })).toHaveAttribute(
    "aria-sort",
    "descending",
  );

  await page.getByRole("searchbox").clear();
  await button(page, "Stage").click();
  const stages = await page.locator("tbody tr td:nth-child(4)").allTextContents();
  const pipeline = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];
  expect(stages).toHaveLength(50);
  expect(stages).toEqual(stages.toSorted((a, b) => pipeline.indexOf(a) - pipeline.indexOf(b)));
});
