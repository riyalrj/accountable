import { button, expect, heading, message, names, row, test } from "./app";

test("add, edit and delete an organization, with each change still there after a refresh", async ({
  page,
}) => {
  await page.goto("/organizations");
  await expect(names(page)).toHaveCount(20);

  await button(page, "Add organization").click();
  await page.getByLabel("Name").fill("Marigold Books");
  await page.getByLabel("Website").fill("marigoldbooks.example");
  await page.getByLabel("Industry").fill("Retail");
  await page.getByRole("dialog").getByRole("button", { name: "Add organization" }).click();
  await expect(message(page, "Marigold Books added")).toBeVisible();
  await page.reload();
  await expect(names(page)).toHaveCount(21);
  const added = row(page, "Marigold Books");
  await expect(added).toContainText("Retail");
  await expect(added.getByRole("link", { name: "marigoldbooks.example" })).toHaveAttribute(
    "href",
    "https://marigoldbooks.example",
  );

  await button(page, "Edit Marigold Books").click();
  await page.getByLabel("Name").fill("Marigold Bookshop");
  await button(page, "Save changes").click();
  await expect(message(page, "Changes saved")).toBeVisible();
  await page.reload();
  await expect(row(page, "Marigold Bookshop")).toContainText("Retail");

  await button(page, "Delete Marigold Bookshop").click();
  await expect(page.getByRole("alertdialog")).toContainText("It has no contacts or deals.");
  await button(page, "Delete").click();
  await expect(message(page, "Marigold Bookshop deleted")).toBeVisible();
  await page.reload();
  await expect(names(page)).toHaveCount(20);
});

test("the delete message has the right counts, and Cancel changes nothing", async ({ page }) => {
  await page.goto("/organizations");
  await button(page, "Delete Larkspur Hotels").click();
  await expect(page.getByRole("alertdialog")).toContainText(
    "Its 3 contacts and 4 deals will be kept, with no organization set. This can't be undone.",
  );
  await button(page, "Cancel").click();
  await expect(page.getByRole("alertdialog")).toBeHidden();
  await page.reload();
  await expect(row(page, "Larkspur Hotels")).toBeVisible();
});

test("going to a record and Back returns to the same search and sort", async ({ page }) => {
  await page.goto("/organizations");
  await button(page, "Open value").click();
  await button(page, "Open value").click();
  await expect(names(page).first()).toHaveText("Kestrel Freight");

  await page.getByRole("searchbox").pressSequentially("retail");
  const found = ["Maple Row Stores", "Juniper Outdoors"];
  await expect(names(page)).toHaveText(found);

  await page.getByRole("link", { name: "Juniper Outdoors" }).click();
  await expect(heading(page)).toHaveText("Juniper Outdoors");
  await page.goBack();
  await expect(names(page)).toHaveText(found);
  await expect(page.getByRole("searchbox")).toHaveValue("retail");

  await page.getByRole("navigation", { name: "Sections" }).getByText("Organizations").click();
  await expect(names(page)).toHaveCount(20);
  await expect(page.getByRole("searchbox")).toHaveValue("");
});
