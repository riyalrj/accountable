import { button, choose, expect, heading, message, names, row, test } from "./app";

test("add, edit and delete a contact, with each change still there after a refresh", async ({
  page,
}) => {
  await page.goto("/contacts");
  await expect(names(page)).toHaveCount(45);

  await button(page, "Add contact").click();
  await page.getByLabel("Name").fill("Ines Duarte");
  await page.getByLabel("Email").fill("ines@example");
  await choose(page, "Organization", "Harbor Foods");
  const add = page.getByRole("dialog").getByRole("button", { name: "Add contact" });
  await add.click();
  await expect(page.getByText("Enter an email address like name@example.com.")).toBeVisible();
  await page.getByLabel("Email").fill("ines@harborfoods.example");
  await add.click();
  await expect(message(page, "Ines Duarte added")).toBeVisible();
  await page.reload();
  const contact = row(page, "Ines Duarte");
  await expect(contact).toContainText("Harbor Foods");
  await expect(contact).toContainText("Lead");

  await button(page, "Edit Ines Duarte").click();
  await page.getByLabel("Job title").fill("Head Buyer");
  await choose(page, "Status", "Qualified");
  await button(page, "Save changes").click();
  await expect(message(page, "Changes saved")).toBeVisible();
  await page.reload();
  await expect(contact).toContainText("Head Buyer");
  await expect(contact).toContainText("Qualified");
  await expect(contact).toContainText("Harbor Foods");

  await button(page, "Delete Ines Duarte").click();
  await button(page, "Delete").click();
  await expect(message(page, "Ines Duarte deleted")).toBeVisible();
  await page.reload();
  await expect(names(page)).toHaveCount(45);
});

test("the delete message counts deals and activities, and Cancel changes nothing", async ({
  page,
}) => {
  await page.goto("/contacts");
  await button(page, "Delete Grace Okafor").click();
  await expect(page.getByRole("alertdialog")).toContainText(
    /main contact for \d deals?, which will be kept .* The \d activit\w+ logged on them will be deleted too/,
  );
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(row(page, "Grace Okafor")).toBeVisible();
});

test("the status filter works with the search, and Back returns to both", async ({ page }) => {
  await page.goto("/contacts");
  const filter = page.getByRole("group", { name: "Filter by status" });
  await expect(filter).toHaveText(/All 45\s*Lead 16\s*Qualified 9\s*Customer 20/);

  await filter.getByRole("button", { name: "Lead" }).click();
  await expect(names(page)).toHaveCount(16);
  await page.getByRole("searchbox").fill("harbor");
  await expect(names(page)).toHaveText(["Dominic Reyes"]);

  await page.getByRole("link", { name: "Dominic Reyes" }).click();
  await expect(heading(page)).toHaveText("Dominic Reyes");
  await page.goBack();
  await expect(names(page)).toHaveText(["Dominic Reyes"]);
  await expect(filter.getByRole("button", { name: "Lead" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.getByRole("searchbox").fill("zebra");
  await expect(page.getByRole("heading", { name: 'No contact matches "zebra"' })).toBeVisible();
  await button(page, "Clear the search").click();
  await expect(names(page)).toHaveCount(16);
});
