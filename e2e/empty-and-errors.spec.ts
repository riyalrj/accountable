import {
  button,
  choose,
  expect,
  FAILED_REQUEST,
  message,
  names,
  row,
  runCommand,
  test,
} from "./app";

test.describe("with no records", () => {
  test.beforeEach(() => runCommand("clear"));

  test("every table says what goes in it, and the first record can be added", async ({ page }) => {
    for (const [address, noun, name] of [
      ["/organizations", "organization", "Harbor Foods"],
      ["/contacts", "contact", "Grace Okafor"],
      ["/deals", "deal", "Till replacement"],
    ]) {
      await page.goto(address);
      await expect(page.getByRole("heading", { name: `No ${noun}s yet` })).toBeVisible();
      await expect(page.getByRole("table")).toHaveCount(0);

      await button(page, `Add ${noun}`).click();
      await page.getByLabel("Name").fill(name);
      if (noun === "deal") await page.getByLabel("Value in US dollars").fill("48000");
      await page
        .getByRole("dialog")
        .getByRole("button", { name: `Add ${noun}` })
        .click();
      await expect(names(page)).toHaveText([name]);
    }
  });
});

test.describe("with no records, on the dashboard and the board", () => {
  test.beforeEach(() => runCommand("clear"));

  test("both make sense, and the first deal can be added", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("There are no open deals.")).toBeVisible();
    await expect(page.getByText("Nothing to follow up.")).toBeVisible();
    await page.locator("main").getByRole("link", { name: "Pipeline" }).click();
    await expect(page.getByText("Deals will appear here as cards.")).toBeVisible();

    await page.getByRole("button", { name: /^Add .*New/ }).click();
    await page.getByLabel("Name").fill("Till replacement");
    await page.getByLabel("Value in US dollars").fill("48000");
    await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
    await expect(message(page, "Till replacement added")).toBeVisible();

    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page.getByRole("heading", { name: "Open pipeline, 1 deal" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "New: $4,800 expected of $48,000" }),
    ).toBeVisible();
  });
});

test.describe("when the backend can't be reached", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });

  test("a screen says so, and works once it's back", async ({ page }) => {
    await page.goto("/organizations");
    await expect(names(page)).toHaveCount(20);
    // What Vite answers when the backend has stopped
    await page.route("/api/**", (route) => route.fulfill({ status: 502, body: "" }));
    await page.getByRole("link", { name: "Deals" }).click();
    await expect(page.getByRole("alert")).toContainText("can't be reached", { timeout: 10_000 });
    await page.unroute("/api/**");
    await button(page, "Try again").click();
    await expect(names(page)).toHaveCount(50);
  });

  test("a form keeps what was typed", async ({ page }) => {
    await page.goto("/contacts");
    await button(page, "Add contact").click();
    await page.getByLabel("Name").fill("Ines Duarte");
    await page.route("/api/**", (route) => route.abort());
    const form = page.getByRole("dialog");
    await form.getByRole("button", { name: "Add contact" }).click();
    await expect(form.getByRole("alert")).toContainText("can't be reached");
    await expect(page.getByLabel("Name")).toHaveValue("Ines Duarte");
    await page.unroute("/api/**");
    await form.getByRole("button", { name: "Add contact" }).click();
    await expect(message(page, "Ines Duarte added")).toBeVisible();
  });

  test("deleting says so, and works once it's back", async ({ page }) => {
    await page.goto("/organizations");
    await expect(names(page)).toHaveCount(20);
    await page.route("/api/**", (route) => route.fulfill({ status: 502, body: "" }));
    await button(page, "Delete Harbor Foods").click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog.getByRole("alert")).toContainText("can't be reached", { timeout: 10_000 });
    await expect(dialog.getByRole("button", { name: "Delete" })).toBeDisabled();

    await page.unroute("/api/**");
    await dialog.getByRole("button", { name: "Try again" }).click();
    await expect(dialog).toContainText("will be kept, with no organization set.");
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(message(page, "Harbor Foods deleted")).toBeVisible();
    await expect(names(page)).toHaveCount(19);
  });

  test("a form says which lists are missing, and can load them again", async ({ page }) => {
    await page.goto("/deals");
    const linked = await row(page, "Claims portal").getByRole("cell").nth(1).innerText();
    await page.route("/api/**", (route) => route.fulfill({ status: 502, body: "" }));
    await button(page, "Edit Claims portal").click();
    const form = page.getByRole("dialog");
    const organization = form.getByRole("combobox", { name: "Organization" });
    await expect(organization).toHaveText(linked);
    const problem = form.getByRole("alert");
    await expect(problem).toContainText("The organizations and contacts couldn't be loaded.", {
      timeout: 10_000,
    });
    await expect(organization).toHaveText(linked);

    await page.unroute("/api/**");
    await problem.getByRole("button", { name: "Try again" }).click();
    await expect(problem).toHaveCount(0);
    await choose(page, "Organization", "Harbor Foods");
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(message(page, "Changes saved")).toBeVisible();
    await expect(row(page, "Claims portal")).toContainText("Harbor Foods");
  });
});
