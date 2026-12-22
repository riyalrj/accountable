import type { Page } from "@playwright/test";

import { expect, heading, MODES, openIn, test, userMenu } from "./app";
import { check } from "./axe";

const chooseTeammate = (page: Page) => page.getByRole("heading", { name: "Choose a teammate" });

async function signOut(page: Page) {
  await userMenu(page).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
}

test("the menu is on every screen, with your initials, your name and the themes (U7)", async ({
  page,
}) => {
  for (const address of ["/", "/organizations", "/contacts", "/deals", "/pipeline", "/nothing"]) {
    await page.goto(address);
    await expect(heading(page)).toBeVisible();
    await expect(userMenu(page)).toHaveAccessibleName("AR, menu for Alex Rivera");
    await expect(userMenu(page)).toHaveText("AR");
    await expect(userMenu(page)).toHaveAttribute("title", "Menu for Alex Rivera");
  }
  await userMenu(page).click();
  const menu = page.getByRole("menu");
  await expect(menu).toContainText("Alex Rivera");
  await expect(menu.getByRole("menuitemradio")).toHaveText(["Light", "Dark", "System"]);
  await expect(menu.getByRole("menuitemradio", { checked: true })).toHaveText("Light");
  await expect(menu.getByRole("menuitem")).toHaveText(["Sign out"]);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(userMenu(page)).toBeFocused();
});

test("opening the menu leaves the page as it was, free to scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/contacts");
  await expect(page.locator("tbody tr")).toHaveCount(45);
  const width = await page.evaluate(() => document.body.getBoundingClientRect().width);

  await userMenu(page).click();
  await expect(page.getByRole("menu")).toBeVisible();
  // A menu that locked the scrolling would take away the scroll bar, and the page would widen.
  expect(await page.evaluate(() => document.body.getBoundingClientRect().width)).toBe(width);
  await page.mouse.move(640, 500);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect(page.getByRole("menu")).toBeVisible();
});

test("signing out reaches every tab, and Back shows nothing from before (U8)", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Contacts" }).click();
  await expect(page.getByRole("link", { name: "Grace Okafor", exact: true })).toBeVisible();
  const other = await context.newPage();
  await other.goto("/deals");
  await expect(other.getByRole("link", { name: "Till replacement" }).first()).toBeVisible();

  await signOut(page);
  await expect(chooseTeammate(page)).toBeVisible();
  await expect(chooseTeammate(other)).toBeVisible();
  await expect(other.getByText("Till replacement")).toHaveCount(0);

  await page.goBack();
  await expect(chooseTeammate(page)).toBeVisible();
  await expect(page.getByText("Grace Okafor")).toHaveCount(0);
  await expect(page.getByText("Harbor Foods")).toHaveCount(0);

  // The next person sees their own name.
  await page.getByRole("button", { name: "Jordan Lee" }).click();
  await expect(userMenu(page)).toHaveAccessibleName("JL, menu for Jordan Lee");
  await expect(userMenu(other)).toHaveAccessibleName("JL, menu for Jordan Lee");
});

for (const mode of MODES) {
  test(`the open menu passes the accessibility checks in ${mode} mode`, async ({ page }) => {
    await openIn(page, mode);
    await userMenu(page).click();
    await expect(page.getByRole("menu")).toBeVisible();
    await check(page, `the menu, ${mode}`);
  });
}
