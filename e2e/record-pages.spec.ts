import { button, expect, FAILED_REQUEST, heading, names, row, test } from "./app";

test("each page shows its linked records, and the links go both ways", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("link", { name: "Kestrel Freight" }).click();
  await expect(heading(page)).toHaveText("Kestrel Freight");
  await expect(page.getByRole("main")).toContainText("$115,500");

  await page.getByRole("link", { name: "Fleet tracking" }).click();
  await expect(heading(page)).toHaveText("Fleet tracking");
  await expect(page.getByRole("main")).toContainText("$74,000");

  await page.getByRole("link", { name: "Omar Farouk" }).click();
  await expect(heading(page)).toHaveText("Omar Farouk");
  await expect(page.getByRole("link", { name: "Fleet tracking" }).first()).toBeVisible();

  await page.getByRole("link", { name: "Kestrel Freight" }).first().click();
  await expect(heading(page)).toHaveText("Kestrel Freight");
  await expect(page.getByRole("link", { name: "Omar Farouk" })).toBeVisible();
});

test("a change on a record's page shows there at once", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("link", { name: "Harbor Foods" }).click();
  await button(page, "Edit Harbor Foods").click();
  await page.getByLabel("Notes").fill("Prefers calls before noon.\nInvoices go to Priya.");
  await button(page, "Save changes").click();
  await expect(page.getByText("Prefers calls before noon.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Invoices go to Priya.")).toBeVisible();
});

test.describe("after an organization is deleted", () => {
  // Its own address is opened again, to see what that shows.
  test.use({ expectedErrors: [FAILED_REQUEST] });

  test("its contacts and deals are still there, and its page says it's gone", async ({ page }) => {
    await page.goto("/organizations");
    await page.getByRole("link", { name: "Bluebird Bakery" }).click();
    await expect(heading(page)).toHaveText("Bluebird Bakery");
    const address = page.url();
    await button(page, "Delete Bluebird Bakery").click();
    await button(page, "Delete").click();
    await expect(page).toHaveURL("/organizations");
    await expect(names(page)).toHaveCount(19);

    await page.goto("/contacts");
    await expect(names(page)).toHaveCount(45);
    await expect(row(page, "Sofia Marino")).not.toContainText("Bluebird");
    await page.goto("/deals");
    await expect(row(page, "Recipe database")).toContainText("Sofia Marino");
    await expect(row(page, "Recipe database")).not.toContainText("Bluebird");

    await page.goto(address);
    await expect(page.getByRole("heading", { name: "This record doesn't exist" })).toBeVisible();
  });
});
