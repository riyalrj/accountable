import {
  addOrganization,
  button,
  countSettingsLoads,
  expect,
  heading,
  idOf,
  message,
  names,
  SIGNED_OUT,
  signedInAs,
  test,
} from "./app";
import { teamShortDate } from "./dates";

const choose = (page: import("@playwright/test").Page) =>
  page.getByRole("heading", { name: "Choose a teammate" });

test.describe("signed out", () => {
  test.use({ storageState: SIGNED_OUT });

  test("every address shows the sign-in screen, then the one opened (U1, U9)", async ({ page }) => {
    for (const address of [
      "/",
      "/organizations",
      "/contacts",
      "/deals",
      "/pipeline",
      "/nothing-here",
    ]) {
      await page.goto(address);
      await expect(choose(page), address).toBeVisible();
      await expect(page.getByRole("navigation")).toHaveCount(0);
      await expect(page).toHaveTitle("Sign in - Accountable");
    }

    const id = await idOf(page, "deals", "Till replacement");
    await page.goto(`/deals/${id}`);
    await expect(choose(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "New teammate" })).toBeVisible();
    await expect(
      page.getByText("This is the local app, with its own data. No password needed."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Alex Rivera" }).click();
    await expect(heading(page)).toHaveText("Till replacement");
    expect(new URL(page.url()).pathname).toBe(`/deals/${id}`);
  });

  test("every request under /api is refused", async ({ page }) => {
    for (const address of ["/api/deals", "/api/me", "/api/nothing-here"]) {
      expect((await page.request.get(address)).status(), address).toBe(401);
    }
    const someoneElse = { Authorization: "Bearer made-up-nobody" };
    expect((await page.request.get("/api/deals", { headers: someoneElse })).status()).toBe(401);
    const saved = await page.request.post("/api/organizations", { data: { name: "Not saved" } });
    expect(saved.status()).toBe(401);
  });

  test("signing in lasts through a refresh, and reaches a new tab (U5)", async ({
    page,
    context,
  }) => {
    await page.goto("/contacts");
    await page.getByRole("button", { name: "Jordan Lee" }).click();
    await expect(heading(page)).toHaveText("Contacts");
    await page.reload();
    await expect(heading(page)).toHaveText("Contacts");

    const tab = await context.newPage();
    await tab.goto("/organizations");
    await expect(heading(tab)).toHaveText("Organizations");
  });

  test("when the browser won't keep anything, choosing a teammate lasts through a save", async ({
    page,
  }) => {
    await page.addInitScript(() =>
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("Access is denied for this document.", "SecurityError");
        },
      }),
    );
    const settingsLoads = countSettingsLoads(page);
    await page.goto("/organizations");
    await page.getByRole("button", { name: "Alex Rivera" }).click();
    await expect(names(page)).toHaveCount(20);
    // Setting up the sign-in again would look for the choice in the browser, and not find it.
    await addOrganization(page, "Marigold Books");
    await expect(names(page)).toHaveCount(21);
    expect(settingsLoads()).toBe(1);
    await expect(heading(page)).toHaveText("Organizations");
  });

  test("a new teammate is asked for a name once, and it's on what they add (U6)", async ({
    page,
    browser,
    baseURL,
  }) => {
    await page.goto("/contacts");
    await page.getByRole("button", { name: "New teammate" }).click();
    await expect(page.getByRole("heading", { name: "What's your name?" })).toBeVisible();
    await button(page, "Continue").click();
    await expect(page.getByText("Enter your name.")).toBeVisible();
    await page.getByLabel("Your name").fill("Priya Shah");
    await button(page, "Continue").click();
    await expect(heading(page)).toHaveText("Contacts");

    await button(page, "Add contact").click();
    await page.getByLabel("Name").fill("Ines Duarte");
    await page.getByRole("dialog").getByRole("button", { name: "Add contact" }).click();
    await expect(message(page, "Ines Duarte added")).toBeVisible();
    await page.getByRole("link", { name: "Ines Duarte", exact: true }).click();
    await expect(page.getByText(`Added by Priya Shah, ${teamShortDate()}`)).toBeVisible();

    await page.reload();
    await expect(heading(page)).toHaveText("Ines Duarte");

    // Another browser doesn't ask again.
    const other = await browser.newContext({
      baseURL,
      storageState: signedInAs("made-up-new", baseURL!),
    });
    const otherPage = await other.newPage();
    await otherPage.goto("/contacts");
    await expect(heading(otherPage)).toHaveText("Contacts");
    await other.close();
  });
});
